// REQ-1672, REQ-1580, REQ-1581, REQ-1582: orquestación del cambio de tarifa con un repositorio en memoria.
import { describe, it, expect } from "vitest";
import { revisarTarifa, confirmarTarifa, aplicarVigentes, descartarTarifa, type DepsTarifa } from "./tarifa";
import type { Aviso, Renglon, TarifasRepo } from "./tarifa-repo";
import type { ProveedorFila } from "./repository";
import type { Correo } from "./lib/correo";

const exotic = { id: "exotic", nombre: "Exotic Escapes", correos: ["angela@exotic.in"], correosInvalidos: [], contacto: "Angela", idioma: "es" } as unknown as ProveedorFila;
const rates = { pct: { programa: 0.3, tour: 0.3, privado: 0.25, traslado: 0.3 }, minTourUsd: 10 };

function mundo(hoy = "2026-11-11T18:00:00Z", conRates = true) {
  const anexo: Renglon[] = [{ id: "a1", proveedorId: "exotic", producto: "Triángulo de Oro", neto: 1000, moneda: "USD", kind: "programa", publicado: null, tripId: "t1", optionId: "o1", desde: "2026-01-01" }];
  const avisos: Aviso[] = [];
  const precios: Record<string, { moneda: string; adult: number | null }> = { "t1/o1": { moneda: "USD", adult: 1300 } };
  const enviados: Correo[] = []; const preguntas: Correo[] = []; const whatsapp: string[] = [];
  let n = 0;
  const repo: TarifasRepo = {
    anexo: async (id) => anexo.filter((r) => r.proveedorId === id),
    renglon: async (id) => anexo.find((r) => r.id === id) ?? null,
    actualizarRenglon: async (id, neto, desde) => { Object.assign(anexo.find((r) => r.id === id)!, { neto, desde }); },
    crearAviso: async (a) => { const x = { ...a, numero: ++n, nota: "", confirmadoPor: null, confirmadoEn: null }; avisos.push(x); return { ...x }; },
    avisos: async (es) => avisos.filter((a) => es.includes(a.estado)).map((a) => ({ ...a })),
    aviso: async (k) => { const a = avisos.find((x) => x.id === k || x.numero === Number(k)); return a ? { ...a } : null; },
    guardarAviso: async (id, c) => { Object.assign(avisos.find((a) => a.id === id)!, c); },
  };
  const deps: DepsTarifa & { proveedor: (id: string) => Promise<ProveedorFila | null> } = {
    repo, hoy, rates: conRates ? rates : null, nuevoId: () => `av${n + 1}`,
    enviar: async (c) => { enviados.push(c); return `<${enviados.length}@r>`; },
    preguntar: async (c) => { preguntas.push(c); },
    avisarPO: async (t) => { whatsapp.push(t); },
    precioOpcion: async (t, o) => precios[`${t}/${o}`] ?? null,
    guardarPrecio: async (t, o, adult) => { precios[`${t}/${o}`].adult = adult; },
    proveedor: async () => exotic,
  };
  return { deps, anexo, avisos, precios, enviados, preguntas, whatsapp };
}
const msg = (texto: string, id = "<m1@x>") => ({ messageId: id, asunto: "Tarifas 2027", texto });

describe("REQ-1672: aviso de cambio de tarifa", () => {
  it("REQ-1672: con fecha y monto avisa al PO con antes/después y precio en la página, sin tocar nada", async () => {
    const w = mundo();
    const a = await revisarTarifa(exotic, msg("A partir del 1 de abril de 2027 el Triángulo de Oro sube de 1,000 a 1,080 USD."), w.deps);
    expect(a).toMatchObject({ estado: "por_confirmar", tarifaId: "a1", netoNuevo: 1080, desde: "2027-04-01" });
    expect(w.whatsapp[0]).toMatch(/T-1.*de 1,000 USD a 1,080 USD.*de 1,300 a 1,404/);
    expect(w.enviados).toEqual([]);
    expect(w.anexo[0].neto).toBe(1000);
    expect(w.precios["t1/o1"].adult).toBe(1300);
  });
  it("REQ-1582 REQ-11156: sin fecha, Mila deja la pregunta como borrador en el mismo hilo, no la envía y no avisa al PO; con la fecha en la respuesta, ya avisa", async () => {
    const w = mundo();
    const a = await revisarTarifa(exotic, msg("El Triángulo de Oro ahora cuesta 1,080 USD."), w.deps);
    expect(a?.estado).toBe("falta_fecha");
    expect(w.preguntas[0]).toMatchObject({ subject: "Re: Tarifas 2027", inReplyTo: "<m1@x>" });
    expect(w.preguntas[0].text).toMatch(/a partir de qué fecha/);
    expect(w.whatsapp).toEqual([]);
    const b = await revisarTarifa(exotic, msg("Aplica desde el 15 de enero.", "<m2@x>"), w.deps);
    expect(b).toMatchObject({ estado: "por_confirmar", desde: "2027-01-15" });
    expect(w.whatsapp).toHaveLength(1);
    expect(w.enviados).toEqual([]);
  });
  it("REQ-1672: un correo que no habla de tarifas no crea aviso", async () => {
    const w = mundo();
    expect(await revisarTarifa(exotic, msg("Les mando las fotos 2027 del hotel"), w.deps)).toBeNull();
    expect(w.avisos).toEqual([]);
  });
});

describe("REQ-1672/REQ-1580/REQ-1581: la confirmación del PO detona el comando", () => {
  it("REQ-1672: lo citado de nuestro correo no cuenta como aviso del proveedor", async () => {
    const w = mundo();
    const citado = "\n\nEl vie, 18 dic 2026 a las 3:23, Travel Puzzle <c@tp.test>\nescribió:\n\n> La tarifa sube de 1,000 a 1,080 USD desde el 1 de abril de 2027.";
    expect(await revisarTarifa(exotic, msg(`Hola, Mila: agendemos una llamada la primera semana de enero.${citado}`), w.deps)).toBeNull();
    expect(w.avisos).toEqual([]);
    expect([...w.enviados, ...w.preguntas]).toEqual([]);
  });
  it("REQ-1672: si ya rige, confirmar responde «quedamos enterados», actualiza el anexo y el precio", async () => {
    const w = mundo("2027-04-02T18:00:00Z");
    await revisarTarifa(exotic, msg("Desde el 1 de abril de 2027 el Triángulo de Oro sube de 1,000 a 1,080 USD."), w.deps);
    expect(await confirmarTarifa(1, "PO", w.deps)).toEqual({ ok: true, estado: "aplicado" });
    expect(w.enviados[0].text).toMatch(/Quedamos enterados de la nueva tarifa de Triángulo de Oro: 1,080 USD a partir del 2027-04-01/);
    expect(w.enviados[0]).toMatchObject({ inReplyTo: "<m1@x>", subject: "Re: Tarifas 2027" });
    expect(w.anexo[0]).toMatchObject({ neto: 1080, desde: "2027-04-01" });
    expect(w.precios["t1/o1"].adult).toBe(1404);
    expect(w.avisos[0]).toMatchObject({ estado: "aplicado", confirmadoPor: "PO" });
  });
  it("REQ-1672: si rige después, confirma y el precio cambia hasta ese día (revisión de cada hora)", async () => {
    const w = mundo();
    await revisarTarifa(exotic, msg("Desde el 1 de abril de 2027 el Triángulo de Oro sube de 1,000 a 1,080 USD."), w.deps);
    expect(await confirmarTarifa("1", "PO", w.deps)).toEqual({ ok: true, estado: "confirmado" });
    expect(w.precios["t1/o1"].adult).toBe(1300);
    expect(await aplicarVigentes(w.deps)).toEqual({ aplicados: 0, errores: [] });
    w.deps.hoy = "2027-04-01T07:00:00Z";
    expect(await aplicarVigentes(w.deps)).toEqual({ aplicados: 1, errores: [] });
    expect(w.precios["t1/o1"].adult).toBe(1404);
  });
  it("REQ-1581: si el neto baja, el precio en la página baja", async () => {
    const w = mundo("2027-04-02T18:00:00Z");
    await revisarTarifa(exotic, msg("Desde el 1 de abril de 2027 el Triángulo de Oro baja de 1,000 a 950 USD."), w.deps);
    await confirmarTarifa(1, "PO", w.deps);
    expect(w.precios["t1/o1"].adult).toBe(1235);
  });
  it("REQ-1672: sin confirmación nada cambia; no se confirma dos veces ni uno descartado", async () => {
    const w = mundo("2027-04-02T18:00:00Z");
    await revisarTarifa(exotic, msg("Desde el 1 de abril de 2027 el Triángulo de Oro sube de 1,000 a 1,080 USD."), w.deps);
    expect(await descartarTarifa(1, w.deps)).toEqual({ ok: true, estado: "descartado" });
    expect(await confirmarTarifa(1, "PO", w.deps)).toMatchObject({ ok: false });
    expect(w.enviados).toEqual([]);
    expect(w.anexo[0].neto).toBe(1000);
    expect(w.precios["t1/o1"].adult).toBe(1300);
  });
  it("REQ-1672: sin márgenes o con moneda distinta, confirma el anexo pero no toca el precio y lo reporta", async () => {
    const w = mundo("2027-04-02T18:00:00Z", false);
    await revisarTarifa(exotic, msg("Desde el 1 de abril de 2027 el Triángulo de Oro sube de 1,000 a 1,080 USD."), w.deps);
    expect(await confirmarTarifa(1, "PO", w.deps)).toEqual({ ok: false, motivo: "faltan los márgenes (secreto MARKUP_RATES)" });
    expect(w.anexo[0].neto).toBe(1080);
    expect(w.precios["t1/o1"].adult).toBe(1300);
    expect(w.avisos[0]).toMatchObject({ estado: "confirmado", nota: expect.stringMatching(/MARKUP_RATES/) });
  });
  it("REQ-1580: si el aviso no se ligó a un producto, el panel elige el renglón al confirmar", async () => {
    const w = mundo("2027-04-02T18:00:00Z");
    await revisarTarifa(exotic, msg("Desde el 1 de abril de 2027 el circuito sube de 1,000 a 1,080 USD."), w.deps);
    expect(await confirmarTarifa(1, "PO", w.deps)).toMatchObject({ ok: false, motivo: expect.stringMatching(/anexo/) });
    expect(await confirmarTarifa(1, "PO", w.deps, "a1")).toEqual({ ok: true, estado: "aplicado" });
  });
});

// ── REQ-11695 (reemplaza REQ-11685): sin anexo de netos. El PO liga el aviso a un viaje y una opción; se mueve solo
// lo que el aviso nombra, con el mismo margen del producto. Números inventados, no son de ningún proveedor.
import { ligarViaje, vistaPrevia } from "./tarifa";
import type { ViajePrecios } from "./lib/tarifas";

function mundoViaje(hoy = "2027-04-02T18:00:00Z") {
  const w = mundo(hoy, false);
  w.anexo.length = 0; // REQ-10533: no hay anexo de netos
  const viajes: Record<string, ViajePrecios> = {
    t9: { moneda: "USD", options: [{ id: "o1", name: "Doble", adult: 1300, child: 700, infant: 100 }], extras: [{ name: "Habitación individual", price: 390 }], seasons: [{ name: "Temporada alta", supplement: 250 }] },
  };
  const guardados: string[] = [];
  w.deps.viaje = async (id) => (viajes[id] ? structuredClone(viajes[id]) : null);
  w.deps.guardarViaje = async (id, v) => { viajes[id] = structuredClone(v); guardados.push(id); };
  return { ...w, viajes, guardados };
}
const avisoConceptos = "Desde el 1 de abril de 2027: el adulto sube de 1,000 a 1,080 USD y el niño de 600 a 630 USD.";

describe("REQ-11695: cambio de tarifa con el mismo margen, por precio nombrado", () => {
  it("REQ-11695: el aviso guarda qué precios nombra y no toca nada hasta que el PO liga y confirma", async () => {
    const w = mundoViaje();
    const a = await revisarTarifa(exotic, msg(avisoConceptos), w.deps);
    expect(a).toMatchObject({ estado: "por_confirmar", tarifaId: null, desde: "2027-04-01" });
    expect(JSON.parse(a!.conceptos!)).toHaveLength(2);
    expect(w.whatsapp[0]).toMatch(/adulto: de 1,000 USD a 1,080 USD; niño: de 600 USD a 630 USD/);
    expect(await confirmarTarifa(1, "PO", w.deps)).toMatchObject({ ok: false, motivo: expect.stringMatching(/viaje/) });
    expect(w.enviados).toEqual([]);
    expect(w.guardados).toEqual([]);
  });
  it("REQ-11695: ligado al viaje, la vista previa muestra antes → después y confirmar aplica solo adulto y niño", async () => {
    const w = mundoViaje();
    await revisarTarifa(exotic, msg(avisoConceptos), w.deps);
    expect(await ligarViaje(1, "t9", "o1", w.deps)).toEqual({ ok: true });
    expect(await vistaPrevia((await w.deps.repo.aviso(1))!, w.deps)).toEqual({ ok: true, cambios: [{ concepto: "adulto", antes: 1300, despues: 1404 }, { concepto: "nino", antes: 700, despues: 735 }] });
    expect(await confirmarTarifa(1, "PO", w.deps)).toEqual({ ok: true, estado: "aplicado" });
    expect(w.viajes.t9.options[0]).toMatchObject({ adult: 1404, child: 735, infant: 100 });
    expect(w.viajes.t9.extras[0].price).toBe(390);
    expect(w.viajes.t9.seasons[0].supplement).toBe(250);
    expect(w.enviados[0].text).toMatch(/Quedamos enterados de las nuevas tarifas de [\s\S]*Doble[\s\S]*adulto: de 1,000 USD a 1,080 USD/);
    expect(w.enviados[0]).toMatchObject({ inReplyTo: "<m1@x>" });
    expect(w.enviados[0].text).not.toMatch(/1,404|735/); // el precio público no va al proveedor
    expect(JSON.parse(w.avisos[0].precios!)).toHaveLength(2);
  });
  it("REQ-11695: si rige después, guarda el precio al confirmar y la revisión de cada hora lo aplica una sola vez", async () => {
    const w = mundoViaje("2027-03-01T18:00:00Z");
    await revisarTarifa(exotic, msg(avisoConceptos), w.deps);
    await ligarViaje(1, "t9", "o1", w.deps);
    expect(await confirmarTarifa(1, "PO", w.deps)).toEqual({ ok: true, estado: "confirmado" });
    expect(w.viajes.t9.options[0].adult).toBe(1300);
    w.deps.hoy = "2027-04-01T07:00:00Z";
    expect(await aplicarVigentes(w.deps)).toEqual({ aplicados: 1, errores: [] });
    expect(await aplicarVigentes(w.deps)).toEqual({ aplicados: 0, errores: [] });
    expect(w.viajes.t9.options[0]).toMatchObject({ adult: 1404, child: 735 });
    expect(w.guardados).toHaveLength(1);
  });
  it("REQ-11695: si el precio cambió por otro lado antes de que rija, no lo toca y deja nota", async () => {
    const w = mundoViaje("2027-03-01T18:00:00Z");
    await revisarTarifa(exotic, msg(avisoConceptos), w.deps);
    await ligarViaje(1, "t9", "o1", w.deps);
    await confirmarTarifa(1, "PO", w.deps);
    w.viajes.t9.options[0].adult = 1350;
    w.deps.hoy = "2027-04-01T07:00:00Z";
    const r = await aplicarVigentes(w.deps);
    expect(r.aplicados).toBe(0);
    expect(r.errores[0]).toMatch(/T-1: .*cambió/);
    expect(w.viajes.t9.options[0]).toMatchObject({ adult: 1350, child: 700 });
    expect(w.avisos[0]).toMatchObject({ estado: "confirmado", nota: expect.stringMatching(/revísalo a mano/) });
  });
  it("REQ-11695: con moneda distinta no confirma, no escribe al proveedor ni cambia precios, y deja nota", async () => {
    const w = mundoViaje();
    await revisarTarifa(exotic, msg("Desde el 1 de abril de 2027 el adulto sube de EUR 1,000 a EUR 1,080."), w.deps);
    await ligarViaje(1, "t9", "o1", w.deps);
    expect(await confirmarTarifa(1, "PO", w.deps)).toMatchObject({ ok: false, motivo: expect.stringMatching(/EUR.*USD/) });
    expect(w.enviados).toEqual([]);
    expect(w.viajes.t9.options[0].adult).toBe(1300);
    expect(w.avisos[0]).toMatchObject({ estado: "por_confirmar", nota: expect.stringMatching(/EUR/) });
  });
  it("REQ-11695 REQ-11156: un monto sin decir a qué precio aplica no cambia nada y Mila deja la pregunta como borrador, sin enviarla; la respuesta completa el aviso", async () => {
    const w = mundoViaje();
    const a = await revisarTarifa(exotic, msg("Desde el 1 de abril de 2027 el circuito sube de 1,000 a 1,080 USD."), w.deps);
    expect(a).toMatchObject({ estado: "falta_monto" });
    expect(a!.pidioConcepto).toBeTruthy();
    expect(w.preguntas[0]).toMatchObject({ inReplyTo: "<m1@x>", subject: "Re: Tarifas 2027" });
    expect(w.preguntas[0].text).toMatch(/a qué precio aplica/);
    expect(await confirmarTarifa(1, "PO", w.deps)).toMatchObject({ ok: false });
    const b = await revisarTarifa(exotic, msg("Es la tarifa por adulto: de 1,000 a 1,080 USD.", "<m2@x>"), w.deps);
    expect(b).toMatchObject({ estado: "por_confirmar", desde: "2027-04-01" });
    expect(JSON.parse(b!.conceptos!)).toEqual([{ concepto: "adulto", netoAntes: 1000, netoNuevo: 1080 }]);
    expect(w.avisos).toHaveLength(1);
    expect(w.guardados).toEqual([]);
    expect(w.enviados).toEqual([]);
  });
});

describe("REQ-10535: el aviso se liga solo al viaje por el código o nombre del proveedor", () => {
  const texto = (quien: string) => `${quien}: a partir del 1 de abril de 2027 el adulto sube de 1,000 a 1,080 USD.`;
  const viajes = [
    { tripId: "t7", codigos: ["TO7"], titulo: "Triángulo de Oro clásico", opciones: ["o1"] },
    { tripId: "t70", codigos: ["TO70"], titulo: "Rajastán completo", opciones: ["o1", "o2"] },
    { tripId: "tv", codigos: ["VT"], titulo: "Torre Eiffel", opciones: ["o1"] },
    { tripId: "td", codigos: ["5D"], titulo: "Sena de noche", opciones: ["o1"] },
  ];
  const conViajes = () => { const w = mundo(); w.anexo.length = 0; w.deps.viajesDelProveedor = async () => viajes; return w; };

  it("REQ-10535: con el código deja puesto el viaje y, si solo tiene una opción, la opción", async () => {
    const w = conViajes();
    const a = await revisarTarifa(exotic, msg(texto("TO7")), w.deps);
    expect(a).toMatchObject({ tripId: "t7", optionId: "o1", estado: "por_confirmar" });
    expect(w.avisos[0]).toMatchObject({ tripId: "t7", optionId: "o1" });
  });

  it("REQ-10535: con el nombre original liga el viaje y deja la opción al PO si hay varias", async () => {
    const a = await revisarTarifa(exotic, msg(texto("rajastan completo")), conViajes().deps);
    expect(a).toMatchObject({ tripId: "t70" });
    expect(a?.optionId ?? null).toBeNull();
  });

  it("REQ-10535: sin liga clara (dos viajes, código solo de letras o parecido) elige el PO", async () => {
    for (const quien of ["TO7 y TO70", "VT", "TO7-B", "crucero 5D", "Circuito nuevo"]) {
      const a = await revisarTarifa(exotic, msg(texto(quien)), conViajes().deps);
      expect(a?.tripId ?? null, quien).toBeNull();
    }
  });
});
