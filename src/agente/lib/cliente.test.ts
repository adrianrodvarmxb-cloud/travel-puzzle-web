// REQ-11175 (retoma REQ-3356 y REQ-3357): Mila solo ve las reservas y pagos del titular verificado.
// npx vitest run src/agente/lib/cliente.test.ts
import { describe, it, expect } from "vitest";
import { verificarTitular, resumenReserva, mismoTelefono, clientesEncendido, datosServicio, puntoDeTour } from "./cliente";
import { normalizarEntrega } from "@/booking/lib/pases";

const sol = (o: object) => ({ id: "r1", ref: "SOL-20261210-E180", tripTitle: "Triángulo de Oro", kind: "reserva", status: "quoted", date: "2027-04-01", endDate: null,
  optionName: "Doble", adults: 2, children: 0, infants: 0, email: "ana@correo.com", phone: "+52 555 000 0002", notes: "nota interna", ...o });
const s1 = sol({});
const s2 = sol({ id: "r2", ref: "SOL-20261210-ZZZZ", phone: "+52 55 0000 0000", email: "otro@correo.com" });
const pagos = [
  { requestId: "r1", kind: "anticipo", amountCentavos: 2600000, currency: "MXN", status: "paid", paidAt: new Date("2026-11-10T10:00:00Z"), checkoutUrl: "https://pay/x", expiresAt: new Date("2026-11-11") },
  { requestId: "r1", kind: "liquidacion", amountCentavos: 2600000, currency: "MXN", status: "pending", paidAt: null, checkoutUrl: "https://pay/y", expiresAt: new Date("2026-12-01") },
];

describe("REQ-11175: verificación del titular", () => {
  it("REQ-11175: el número de WhatsApp coincide con el de la reserva (con o sin 52/1): responde directo", () => {
    expect(mismoTelefono("5215550000002", "+52 555 000 0002")).toBe(true);
    expect(verificarTitular({ telefono: "525550000002" }, [s1, s2])).toEqual({ ok: true, via: "telefono", ids: ["r1"] });
  });
  it("REQ-11175: si el número no coincide, pide folio y correo; con ambos correctos responde solo esa reserva", () => {
    expect(verificarTitular({ telefono: "5219999999999" }, [s1, s2])).toEqual({ ok: false, pide: "folio_y_correo" });
    expect(verificarTitular({ telefono: "5219999999999", folio: "sol-20261210-e180", correo: "ANA@correo.com " }, [s1, s2])).toEqual({ ok: true, via: "folio_y_correo", ids: ["r1"] });
  });
  it("REQ-11175: folio correcto con correo de otra persona no da nada", () => {
    expect(verificarTitular({ folio: "SOL-20261210-E180", correo: "otro@correo.com" }, [s1, s2])).toEqual({ ok: false, pide: "folio_y_correo" });
  });
  it("REQ-11175: solo el folio, sin correo y desde otro número, no da nada", () => {
    expect(verificarTitular({ telefono: "5219999999999", folio: "SOL-20261210-E180" }, [s1])).toEqual({ ok: false, pide: "folio_y_correo" });
  });
});

describe("REQ-11175: resumen de la reserva para el titular", () => {
  it("REQ-11175: estado, qué sigue, viaje, fecha, personas, pagos hechos y pendiente con su liga; sin notas internas", () => {
    const r = resumenReserva(s1, pagos, new Date("2026-11-12T12:00:00Z"));
    expect(r).toMatchObject({ folio: "SOL-20261210-E180", viaje: "Triángulo de Oro", estado: "Cotizada", fecha: "2027-04-01", personas: "2 adultos", opcion: "Doble",
      pagos: [{ concepto: "Anticipo", monto: "$26,000.00 MXN", estado: "pagado", fecha: "2026-11-10" }, { concepto: "Liquidación", monto: "$26,000.00 MXN", estado: "pendiente", liga: "https://pay/y" }] });
    expect(r.queSigue).toMatch(/liga de pago/);
    expect(JSON.stringify(r)).not.toContain("nota interna");
  });
  it("REQ-11175: una liga de pago vencida no se manda", () => {
    const r = resumenReserva(s1, pagos, new Date("2026-12-02T00:00:00Z"));
    expect(r.pagos[1]).toEqual({ concepto: "Liquidación", monto: "$26,000.00 MXN", estado: "liga vencida" });
  });
  it("REQ-11175: tarjeta retenida: Mila sabe que no hay cargo todavía y qué sigue (como la ficha)", () => {
    const held = [{ requestId: "r1", kind: "total", amountCentavos: 1400, currency: "MXN", status: "held", paidAt: null, checkoutUrl: "https://pay/h", expiresAt: new Date("2026-12-11") }];
    const r = resumenReserva(sol({ status: "held" }), held, new Date("2026-12-10T20:30:00Z"));
    expect(r.estado).toBe("Tarjeta retenida");
    expect(r.pagos).toEqual([{ concepto: "Pago total", monto: "$14.00 MXN", estado: "tarjeta retenida, sin cargo todavía" }]);
    expect(r.queSigue).toMatch(/si hay lugar, se cobra/);
    expect(JSON.stringify(r)).not.toContain("https://pay/h");
  });
  it("REQ-11175: retención liberada se dice sin cargo", () => {
    const rel = [{ requestId: "r1", kind: "total", amountCentavos: 1400, currency: "MXN", status: "released", paidAt: null, checkoutUrl: "x", expiresAt: new Date() }];
    expect(resumenReserva(s1, rel, new Date()).pagos[0].estado).toBe("retención liberada, sin cargo");
  });
  it("REQ-11175: la bandera AGENTE_CLIENTES_ON manda", () => {
    expect(clientesEncendido({ AGENTE_CLIENTES_ON: "true" })).toBe(true);
    expect(clientesEncendido({ AGENTE_CLIENTES_ON: "false" })).toBe(false);
    expect(clientesEncendido({})).toBe(false);
  });
});

describe("REQ-11181: la reserva trae si procede cancelar o cambiar", () => {
  it("REQ-11181: con la política de su ficha, el resumen dice si procede y por qué", () => {
    const r = resumenReserva(sol({ date: "2026-12-20" }), [], new Date("2026-12-10T20:00:00Z"), { type: "standard", tiers: [] });
    expect(r.cancelacionYCambios).toMatchObject({ cancelar: { procede: true, reembolsoPct: 100 }, cambiar: { procede: true } });
  });
  it("REQ-11181: cerrada o sin política, no trae evaluación", () => {
    expect(resumenReserva(sol({ status: "closed" }), [], new Date(), { type: "standard", tiers: [] }).cancelacionYCambios).toBeUndefined();
    expect(resumenReserva(sol({}), [], new Date(), null).cancelacionYCambios).toBeUndefined();
  });
  it("REQ-11187: Mila le da al titular sus boletos (código por pasajero o pase por URL) de cualquier proveedor", () => {
    const pases = normalizarEntrega("TourCMS", [{ servicio: "Louvre", codigos: [{ valor: "T1" }, { valor: "T2" }], enlaces: [{ url: "https://op/v.pdf", formato: "pdf" }] }]);
    const r = resumenReserva(sol({ status: "paid" }), [], new Date(), null, pases);
    expect(r.boletos).toEqual(["Louvre", "- Boleto 1 de 2: T1", "- Boleto 2 de 2: T2", "- Abrir boleto (PDF): https://op/v.pdf"]);
    expect(resumenReserva(sol({ status: "paid" }), [], new Date(), null, null).boletos).toBeUndefined();
  });
});

describe("REQ-11214: Mila ve la etapa del dinero de cada reserva", () => {
  const base = { estado: "sin_pagar" as const, pagadoEn: null, devolucionPedidaEn: null, devueltoCentavos: null, devueltoEn: null, reembolsadoCentavos: 0, nota: "interna" };
  it("REQ-11214: cobrado, pagado al proveedor, devolución pedida y devuelta, con la regla", () => {
    expect(resumenReserva(s1, pagos, new Date(), null, null, null).dinero).toMatchObject({ etapa: "cobrado" });
    expect(resumenReserva(s1, pagos, new Date(), null, null, { ...base, estado: "pagado" }).dinero).toMatchObject({ etapa: "pagado_al_proveedor" });
    const pedida = resumenReserva(s1, pagos, new Date(), null, null, { ...base, estado: "devolucion_pedida" }).dinero;
    expect(pedida?.explicacion).toMatch(/en cuanto el operador la regrese/);
    expect(pedida?.regla).toMatch(/solo por el monto que devuelve/);
    const dev = resumenReserva(s1, pagos, new Date(), null, null, { ...base, estado: "devuelto", devueltoCentavos: 1_000_000 }).dinero;
    expect(dev).toMatchObject({ etapa: "devuelto", devueltoPorElOperador: "$10,000.00 MXN" });
  });
  it("REQ-11214: si no se pudo leer, no inventa la etapa; nunca expone la nota interna", () => {
    expect(resumenReserva(s1, pagos, new Date()).dinero).toBeUndefined();
    expect(JSON.stringify(resumenReserva(s1, pagos, new Date(), null, null, { ...base, estado: "pagado" }))).not.toMatch(/interna/);
  });
});

describe("REQ-11225: adicionales elegidos para Mila", () => {
  it("REQ-11225: Mila recibe solo la línea de adicionales, nunca el resto de las notas internas", () => {
    const conNotas = { ...s1, notes: "Nota interna: proveedor confirma el 3\nAdicionales elegidos: Habitación individual (USD 372 por persona)" };
    const r = resumenReserva(conNotas, [], new Date("2026-11-12T12:00:00Z")) as Record<string, unknown>;
    expect(r.adicionales).toBe("Habitación individual (USD 372 por persona)");
    expect(JSON.stringify(r)).not.toContain("Nota interna");
    expect(resumenReserva({ ...s1, notes: "solo internas" }, [], new Date("2026-11-12T12:00:00Z"))).not.toHaveProperty("adicionales");
  });
});

describe("REQ-11338: Mila da los datos del servicio de una reserva pagada (como Viator o GetYourGuide)", () => {
  const pagada = sol({ status: "paid", time: "10:00" });
  it("REQ-11338: con la reserva confirmada por el operador: su número de confirmación, la hora y el punto de encuentro", () => {
    const d = datosServicio(pagada, { provider: "tangol", status: "confirmed", supplierReference: "OX2528" },
      [{ name: "Entrada del Cementerio de la Recoleta", address: "Junín 1760, Buenos Aires", instructions: "Busca la bandera naranja" }]);
    expect(d).toEqual({ confirmacionOperador: "OX2528", hora: "10:00", puntoDeEncuentro: ["Entrada del Cementerio de la Recoleta · Junín 1760, Buenos Aires · Busca la bandera naranja"] });
    const r = resumenReserva(pagada, [], new Date(), null, null, undefined, d);
    expect(r.servicio?.confirmacionOperador).toBe("OX2528");
    expect(r.queSigue).toBe("Tu reserva está pagada y confirmada con el operador. Número de confirmación: OX2528. Cuándo: 1 de abril de 2027, a las 10:00. Punto de encuentro: Entrada del Cementerio de la Recoleta · Junín 1760, Buenos Aires · Busca la bandera naranja. Todo esto también te llega por correo.");
    // Sin datos del servicio, el texto de siempre.
    expect(resumenReserva(pagada, [], new Date()).queSigue).toBe("Tu reserva está pagada; la confirmación con los datos del servicio llega por correo.");
  });
  it("REQ-11338: OCTO (Big Bus) también; sin confirmar todavía no inventa número; cancelada no lo da", () => {
    expect(datosServicio(pagada, { provider: "bigbus-octo", status: "CONFIRMED", supplierReference: "BB-1" }, []).confirmacionOperador).toBe("BB-1");
    expect(datosServicio(pagada, { provider: "tangol", status: "pending", supplierReference: null }, []).confirmacionOperador).toMatch(/en trámite/);
    expect(datosServicio(pagada, { provider: "tangol", status: "canceled", supplierReference: "OX1" }, []).confirmacionOperador).toBeUndefined();
  });
  it("REQ-11338: sin reserva por API ni datos, no agrega nada (no inventa); con recogida en hotel lo dice", () => {
    expect(datosServicio(sol({ time: "" }), null, [])).toEqual({});
    expect(resumenReserva(sol({}), [], new Date(), null, null, undefined, {}).servicio).toBeUndefined();
    expect(datosServicio(sol({ time: "" }), null, [], true).recogida).toMatch(/hotel/);
  });
});

describe("REQ-11338: punto de encuentro de los tours de catálogo (Tangol, FREETOUR)", () => {
  it("REQ-11338: toma lo que sigue a «Punto de encuentro:» del título del tour (caso real Recoleta, Tangol 48042)", () => {
    const mp = { title: "Horario de salida: 15:30 hs.\r\nPunto de encuentro: Entrada principal del Cementerio de la Recoleta, Junín 1760, Buenos Aires.", coordinates: "" };
    expect(puntoDeTour(mp)).toEqual([{ name: "Entrada principal del Cementerio de la Recoleta, Junín 1760, Buenos Aires." }]);
    const sv = datosServicio(sol({ status: "paid", time: "15:30", date: "2026-12-15" }) as never, { provider: "tangol", status: "CONFIRMED", supplierReference: "OX2528" }, puntoDeTour(mp));
    expect(sv.hora).toBe("15:30");
    expect(sv.confirmacionOperador).toBe("OX2528");
    expect(String(sv.puntoDeEncuentro)).toContain("Junín 1760");
  });
  it("REQ-11338: sin «Punto de encuentro:» usa el título completo; vacío o raro no inventa nada", () => {
    expect(puntoDeTour({ title: "Plaza Mayor, junto a la estatua" })).toEqual([{ name: "Plaza Mayor, junto a la estatua" }]);
    expect(puntoDeTour({ title: "" })).toEqual([]);
    expect(puntoDeTour(null)).toEqual([]);
    expect(puntoDeTour(42)).toEqual([]);
  });
});

describe("REQ-11411: Mila ve si el tutor del menor ya confirmó (se guardó con la reserva)", () => {
  it("REQ-11411: con registro, la reserva dice «confirmado» con la hora y el canal; sin menores no sale nada", () => {
    const g = { v: 1, confirmed: true, at: "2026-12-13T20:00:00.000Z", lang: "es", channel: "reservar", text: "Confirmo que soy padre, madre o tutor del menor, o que tengo su autorización, y que lo acompañará un adulto." };
    const r = resumenReserva(sol({ children: 1, minorGuardian: g }), [], new Date("2026-12-13T21:00:00Z"));
    expect(r.tutorMenor).toEqual({ estado: "confirmado", fecha: "2026-12-13T20:00:00.000Z", canal: "reservar" });
    expect(resumenReserva(sol({ children: 0 }), [], new Date("2026-12-13T21:00:00Z")).tutorMenor).toBeUndefined();
  });
  it("REQ-11411: con menores y sin registro (reservas de antes), dice que falta para que Mila lo pida", () => {
    expect(resumenReserva(sol({ infants: 1 }), [], new Date("2026-12-13T21:00:00Z")).tutorMenor).toEqual({ estado: "pendiente" });
  });
});
describe("REQ-12488: la liga de pago no sale si solo coincide el teléfono (F89)", () => {
  const ahora = new Date("2026-11-20T00:00:00Z");
  it("REQ-12488: por teléfono dice el monto pendiente y cómo recibirla, sin liga", () => {
    const r = resumenReserva(s1, pagos, ahora, null, null, undefined, undefined, "telefono");
    expect(r.pagos[1]).toMatchObject({ estado: "pendiente", monto: "$26,000.00 MXN", comoPagar: expect.stringMatching(/correo.*folio/) });
    expect(JSON.stringify(r)).not.toContain("https://pay/");
  });
  it("REQ-12488: con folio y correo la liga sí sale", () => {
    expect(resumenReserva(s1, pagos, ahora, null, null, undefined, undefined, "folio_y_correo").pagos[1]).toMatchObject({ liga: "https://pay/y" });
  });
});
