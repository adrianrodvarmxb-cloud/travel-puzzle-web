// REQ-1672, REQ-1581, REQ-1582
import { describe, it, expect } from "vitest";
import { pareceCambioTarifa, leerCambio, leerFecha, estadoInicial, renglonDelAviso, precioNuevo, puedeConfirmar, yaRige, textoAvisoPO, correoPideFecha, correoEnterados, leerComandoConfirmo, codigoAviso, type RenglonAnexo , viajePorCodigo } from "./tarifas";

const rates = { pct: { programa: 0.3, tour: 0.3, privado: 0.25, traslado: 0.3 }, minTourUsd: 10 };
const anexo: RenglonAnexo[] = [
  { id: "a1", producto: "Triángulo de Oro", neto: 1000, moneda: "USD", kind: "programa", tripId: "t1", optionId: "o1" },
  { id: "a2", producto: "Kerala", neto: 800, moneda: "USD", kind: "programa", tripId: "t2", optionId: "o1" },
];

describe("REQ-1672: detectar y leer el aviso de cambio de tarifa", () => {
  it("REQ-1672: detecta avisos de cambio en español e inglés y no confunde un correo cualquiera", () => {
    expect(pareceCambioTarifa("Actualización de tarifas", "El Triángulo de Oro sube de 1,000 a 1,080 USD")).toBe(true);
    expect(pareceCambioTarifa("Rates", "Please note our new rate for Kerala: 850 USD")).toBe(true);
    expect(pareceCambioTarifa("Fotos", "Les mando las fotos del hotel")).toBe(false);
  });
  // Formas de los 57 avisos falsos que había en producción el 23-12-2026 (textos parafraseados).
  it.each([
    ["Nuevo Portafolio 2027 - 2028", "Nuestras tarifas son netas. Pedí un archivo actualizado de imágenes. Con tarjeta hay un suplemento del 3 %."],
    ["Acuerdo", "El precio es ajustable por tipo de cambio hasta 30 días antes; pago en USD 45 días antes."],
    ["Contrato", "Valida que los correos para notificar los cambios de tarifas estén creados. Te llamo a las 10."],
    ["Programa de verano 2027", "Las tarifas de las tablas son indicativas porque son dinámicas. Pedimos un depósito de 1.000 €."],
    ["EURORUTAS", "Tenemos nuevos programas cargados en la web a muy buen precio. Las reservas se pagan 35 días antes."],
    ["Partner booking platform", "The 20% is calculated on the in-city price. All products have a 24-hour refund policy."],
    ["Tarifario 2027", "El tarifario 2027 tiene vigencia del 1 de enero al 31 de diciembre de 2027. El tour cuesta USD 70."],
  ])("REQ-1672: hablar de tarifas no es avisar un cambio (%s)", (asunto, texto) => {
    expect(pareceCambioTarifa(asunto, texto)).toBe(false);
  });
  it("REQ-1672: un cambio con fecha y sin monto sí cuenta", () => {
    expect(pareceCambioTarifa("Aviso", "Nuestros precios suben a partir del 1 de abril de 2027.")).toBe(true);
    expect(pareceCambioTarifa("Notice", "Our rates will increase from April 1st.")).toBe(true);
  });
  it("REQ-1672: lee antes, después, moneda y fecha", () => {
    expect(leerCambio("A partir del 1 de abril de 2027, el Triángulo de Oro sube de 1,000 a 1,080 USD.", "2026-11-11")).toEqual({ netoAntes: 1000, netoNuevo: 1080, moneda: "USD", desde: "2027-04-01" });
    expect(leerCambio("Kerala now costs EUR 850, effective from April 1st", "2026-11-11")).toMatchObject({ netoNuevo: 850, moneda: "EUR", desde: "2027-04-01" });
  });
  it("REQ-1582: sin año toma la siguiente fecha; sin fecha no la inventa", () => {
    expect(leerFecha("desde el 15 de diciembre", "2026-11-11")).toBe("2026-12-15");
    expect(leerFecha("a partir del 1 de enero", "2026-11-11")).toBe("2027-01-01");
    expect(leerFecha("ahora cuesta 1,080 USD", "2026-11-11")).toBeUndefined();
  });
  it("REQ-1582: sin fecha queda «falta_fecha»; sin monto «falta_monto»; completo «por_confirmar»", () => {
    expect(estadoInicial({ netoNuevo: 1080 })).toBe("falta_fecha");
    expect(estadoInicial({ desde: "2027-04-01" })).toBe("falta_monto");
    expect(estadoInicial({ netoNuevo: 1080, desde: "2027-04-01" })).toBe("por_confirmar");
  });
  it("REQ-1672: liga el aviso al producto del anexo solo si hay uno claro", () => {
    expect(renglonDelAviso("el triangulo de oro sube", anexo)?.id).toBe("a1");
    expect(renglonDelAviso("Triángulo de Oro y Kerala suben", anexo)).toBeNull();
    expect(renglonDelAviso("otro programa", anexo)).toBeNull();
  });
});

describe("REQ-1672/REQ-1581: confirmación y precio", () => {
  it("REQ-1581: si el neto baja, el precio baja con el mismo margen; un programa no baja del publicado del operador", () => {
    expect(precioNuevo(1080, "programa", rates)).toBe(1404);
    expect(precioNuevo(950, "programa", rates)).toBe(1235);
    expect(precioNuevo(950, "programa", rates, 1300)).toBe(1300);
  });
  it("REQ-1672: el comando solo corre con aviso completo, por confirmar y ligado al anexo", () => {
    const ok = { estado: "por_confirmar" as const, netoNuevo: 1080, desde: "2027-04-01", renglonId: "a1" };
    expect(puedeConfirmar(ok)).toEqual({ ok: true });
    expect(puedeConfirmar({ ...ok, estado: "confirmado" })).toMatchObject({ ok: false });
    expect(puedeConfirmar({ ...ok, estado: "falta_fecha", desde: null })).toMatchObject({ ok: false });
    expect(puedeConfirmar({ ...ok, renglonId: null })).toMatchObject({ ok: false, motivo: expect.stringMatching(/anexo/) });
  });
  it("REQ-1672: el precio cambia el día que rige, no antes", () => {
    expect(yaRige("2027-04-01", "2027-03-31T23:00:00Z")).toBe(false);
    expect(yaRige("2027-04-01", "2027-04-01T06:00:00Z")).toBe(true);
  });
  it("REQ-1672: textos al PO, «quedamos enterados» y petición de fecha", () => {
    const t = textoAvisoPO({ codigo: "T-12", proveedor: "Exotic Escapes", producto: "Triángulo de Oro", netoAntes: 1000, netoNuevo: 1080, moneda: "USD", desde: "2027-04-01", precioAntes: 1300, precioNuevo: 1404 });
    expect(t).toBe("Exotic Escapes avisa cambio de tarifa (T-12): Triángulo de Oro de 1,000 USD a 1,080 USD a partir del 2027-04-01. En la página: de 1,300 a 1,404. Para aceptarlo: botón Confirmar en /admin/tarifas o responde «confirmo T-12».");
    expect(t).not.toMatch(/\n/);
    expect(correoEnterados("es", { contacto: "Angela", producto: "Triángulo de Oro", netoNuevo: 1080, moneda: "USD", desde: "2027-04-01" })).toMatch(/^Hola, Angela:\n\nQuedamos enterados de la nueva tarifa de Triángulo de Oro: 1,080 USD a partir del 2027-04-01/);
    expect(correoPideFecha("en")).toMatch(/from which the new rate applies/);
  });
  it("REQ-1580: lee el comando «confirmo T-12»", () => {
    expect(leerComandoConfirmo("Confirmo t-12")).toBe("T-12");
    expect(leerComandoConfirmo("confirmo")).toBeNull();
    expect(codigoAviso(12)).toBe("T-12");
  });
});

// REQ-11695 (reemplaza REQ-11685): se mueve solo lo que el aviso nombra, cada precio con su propia proporción.
import { leerConceptos, precioProporcional, planPrecios, aplicarPlan, correoPideConcepto, type ViajePrecios } from "./tarifas";

// Números inventados para la prueba; no son netos ni márgenes de ningún proveedor.
const viaje = (): ViajePrecios => ({
  moneda: "USD",
  options: [
    { id: "o1", name: "Doble", adult: 1300, child: 700, infant: null },
    { id: "o2", name: "Triple", adult: 1200, child: 650, infant: 100 },
  ],
  extras: [{ name: "Habitación individual", price: 390 }, { name: "Cena de gala", price: 80 }],
  seasons: [{ name: "Temporada alta", from: "2027-06-01", to: "2027-08-31", supplement: 250 }, { name: "Navidad", from: "2027-12-20", to: "2027-12-31", supplement: 300 }],
});

describe("REQ-11695: leer qué precios nombra el aviso", () => {
  it("REQ-11695: lee adulto y niño en la misma frase, cada uno con su antes y después", () => {
    expect(leerConceptos("El adulto sube de 1,000 a 1,080 USD y el niño de 600 a 630 USD.")).toEqual({
      conceptos: [{ concepto: "adulto", netoAntes: 1000, netoNuevo: 1080 }, { concepto: "nino", netoAntes: 600, netoNuevo: 630 }], sinConcepto: 0,
    });
  });
  it("REQ-11695: lee avisos en inglés", () => {
    expect(leerConceptos("Adult rate from USD 950 to USD 990; child from 500 to 520; infant from 50 to 60").conceptos).toEqual([
      { concepto: "adulto", netoAntes: 950, netoNuevo: 990 }, { concepto: "nino", netoAntes: 500, netoNuevo: 520 }, { concepto: "infante", netoAntes: 50, netoNuevo: 60 },
    ]);
  });
  it("REQ-11695: lee temporadas y extras con su nombre", () => {
    expect(leerConceptos("Temporada alta: de 200 a 220 USD.\nSuplemento habitación individual de 300 a 330 USD.").conceptos).toEqual([
      { concepto: "temporada", nombre: "alta", netoAntes: 200, netoNuevo: 220 }, { concepto: "extra", nombre: "habitación individual", netoAntes: 300, netoNuevo: 330 },
    ]);
  });
  it("REQ-11695: un monto que no dice a qué precio aplica cuenta como sin concepto", () => {
    expect(leerConceptos("A partir del 1 de abril de 2027 el Triángulo de Oro sube de 1,000 a 1,080 USD.")).toEqual({ conceptos: [], sinConcepto: 1 });
    expect(leerConceptos("Les compartimos las tarifas de 2026 a 2027.")).toEqual({ conceptos: [], sinConcepto: 0 });
  });
});

describe("REQ-11695: precio proporcional al neto", () => {
  it("REQ-11695: sube y baja en la misma proporción, redondeado hacia arriba al entero", () => {
    expect(precioProporcional(1300, 1000, 1100)).toBe(1430);
    expect(precioProporcional(1300, 1000, 950)).toBe(1235);
    expect(precioProporcional(1299, 1000, 1080)).toBe(1403);
    expect(precioProporcional(100, 100, 110)).toBe(110);
  });
  it("REQ-11695: solo cambia lo que el aviso nombra; cada precio con su propia proporción", () => {
    const r = planPrecios(viaje(), "o1", [{ concepto: "adulto", netoAntes: 1000, netoNuevo: 1080 }, { concepto: "nino", netoAntes: 600, netoNuevo: 630 }], "USD");
    expect(r).toEqual({ ok: true, cambios: [{ concepto: "adulto", antes: 1300, despues: 1404 }, { concepto: "nino", antes: 700, despues: 735 }] });
  });
  it("REQ-11695: temporada y extra se buscan por nombre en el viaje", () => {
    const r = planPrecios(viaje(), "o1", [{ concepto: "temporada", nombre: "alta", netoAntes: 200, netoNuevo: 220 }, { concepto: "extra", nombre: "habitación individual", netoAntes: 300, netoNuevo: 330 }], "USD");
    expect(r).toEqual({ ok: true, cambios: [{ concepto: "temporada", nombre: "Temporada alta", antes: 250, despues: 275 }, { concepto: "extra", nombre: "Habitación individual", antes: 390, despues: 429 }] });
  });
  it("REQ-11695: sin neto anterior, con moneda distinta o con un precio que no existe, no cambia nada y dice por qué", () => {
    expect(planPrecios(viaje(), "o1", [{ concepto: "adulto", netoNuevo: 1080 }], "USD")).toMatchObject({ ok: false, motivo: expect.stringMatching(/neto anterior/) });
    expect(planPrecios(viaje(), "o1", [{ concepto: "adulto", netoAntes: 1000, netoNuevo: 1080 }], "EUR")).toMatchObject({ ok: false, motivo: expect.stringMatching(/EUR.*USD/) });
    expect(planPrecios(viaje(), "o1", [{ concepto: "infante", netoAntes: 50, netoNuevo: 60 }], "USD")).toMatchObject({ ok: false, motivo: expect.stringMatching(/infante/) });
    expect(planPrecios(viaje(), "o1", [{ concepto: "temporada", nombre: "baja", netoAntes: 1, netoNuevo: 2 }], "USD")).toMatchObject({ ok: false, motivo: expect.stringMatching(/temporada/) });
    expect(planPrecios(viaje(), "o9", [{ concepto: "adulto", netoAntes: 1000, netoNuevo: 1080 }], "USD")).toMatchObject({ ok: false, motivo: expect.stringMatching(/opción/) });
    expect(planPrecios(viaje(), "o1", [], "USD")).toMatchObject({ ok: false });
  });
});

describe("REQ-11695: aplicar el precio guardado una sola vez", () => {
  const cambios = [{ concepto: "adulto" as const, antes: 1300, despues: 1404 }, { concepto: "temporada" as const, nombre: "Temporada alta", antes: 250, despues: 275 }];
  it("REQ-11695: aplica los valores guardados y deja igual lo demás", () => {
    const r = aplicarPlan(viaje(), "o1", cambios);
    if (!r.ok) throw new Error(r.motivo);
    expect(r.viaje.options[0]).toMatchObject({ adult: 1404, child: 700, infant: null });
    expect(r.viaje.options[1]).toMatchObject({ adult: 1200, child: 650 });
    expect(r.viaje.seasons[0].supplement).toBe(275);
    expect(r.viaje.extras).toEqual(viaje().extras);
    expect(r.yaAplicado).toBe(false);
  });
  it("REQ-11695: correr dos veces no aplica dos veces", () => {
    const una = aplicarPlan(viaje(), "o1", cambios);
    if (!una.ok) throw new Error(una.motivo);
    const dos = aplicarPlan(una.viaje, "o1", cambios);
    expect(dos).toMatchObject({ ok: true, yaAplicado: true });
    if (dos.ok) expect(dos.viaje.options[0].adult).toBe(1404);
  });
  it("REQ-11695: si el precio cambió por otro lado desde que se confirmó, no lo toca", () => {
    const v = viaje(); v.options[0].adult = 1350;
    expect(aplicarPlan(v, "o1", cambios)).toMatchObject({ ok: false, motivo: expect.stringMatching(/1,350/) });
  });
  it("REQ-11695: el correo pide a qué precio aplica el monto, y la fecha si falta", () => {
    expect(correoPideConcepto("es", "Angela", false)).toMatch(/a qué precio aplica[\s\S]*adulto, niño, infante/);
    expect(correoPideConcepto("es", undefined, true)).toMatch(/a partir de qué fecha/);
    expect(correoPideConcepto("en", "Angela", false)).toMatch(/which price/);
  });
});

describe("REQ-12441: la fecha no sale del nombre de una imagen", () => {
  it("REQ-12441: «[image: … 2024-03-11 ….jpg]» en la firma no es la fecha de vigencia", () => {
    const texto = "El Triángulo de Oro ahora cuesta 1,080 USD.\n\n[image: Imagen de WhatsApp 2024-03-11 a las 15.35.37.jpg]";
    expect(leerFecha(texto, "2026-12-18")).toBeUndefined();
    expect(estadoInicial(leerCambio(texto, "2026-12-18"))).toBe("falta_fecha");
  });
});

describe("REQ-10535: liga por código del proveedor", () => {
  const codigos = [{ codigo: "TO7", tripId: "t1" }, { codigo: "TOB9", tripId: "t2" }, { codigo: "PC-001", tripId: "t3" }, { codigo: "1080", tripId: "t4" }];
  it("REQ-10535: liga solo con un código completo y de un solo viaje", () => {
    expect(viajePorCodigo("El programa (to7) sube.", codigos)).toBe("t1");
    expect(viajePorCodigo("PC-001: adulto", codigos)).toBe("t3");
    expect(viajePorCodigo("TO7 y TOB9 suben", codigos)).toBeNull();
    expect(viajePorCodigo("TO70, PC-0012 y XTO7", codigos)).toBeNull();
    expect(viajePorCodigo("adulto de 1000 a 1080 USD", codigos)).toBeNull(); // un código solo numérico se confunde con un precio
  });
});
