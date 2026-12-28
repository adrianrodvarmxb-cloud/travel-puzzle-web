import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CONFIG_RESERVA_INICIAL, emergenciaDe } from "./config-inicial";
import { DIRECTORIO_APROBADO } from "@/proveedores/lib/directorio";
import { intentoDe, vistaGracias, type EstadoFolio } from "./gracias";
import { confirmarAntesDeIso, fechaHoraCliente, fechaLimiteRetencion } from "./plazo-cliente";
import { politicaAceptada, politicaEnTexto } from "./voucher";

const EXP = "/mnt/project-files/knowledge/proveedores/jordan-experience-expediente-2026-11-15.md";

describe("REQ-11377: contacto de emergencias 24 h solo desde el expediente", () => {
  it("REQ-11377: Jordan y Fantástica China llevan su número con fuente; los demás vacíos (no consta en su expediente)", () => {
    expect(emergenciaDe("jordan-experience")).toMatchObject({ telefono: "+962 798 985 070" });
    expect(emergenciaDe("jordan-experience")!.fuente).toContain("l.17");
    // REQ-11191: Fantástica China mandó sus dos teléfonos el 16-12-2026 (correo de Zhou Fan).
    expect(emergenciaDe("fantastica-china")).toMatchObject({ telefono: "+86 131 6185 4154", oficina: "+86 10 5869 7082" });
    for (const id of ["exotic-escapes", "inca-world-peru", "destino-colombia", "turismo-asiatico"]) expect(emergenciaDe(id), id).toBeNull();
  });
  it.runIf(existe(EXP))("REQ-11377: el número coincide con el expediente (l.17)", () => {
    expect(readFileSync(EXP, "utf8").split("\n")[16]).toContain("+962 798 985 070");
  });
});

function existe(p: string) { try { readFileSync(p); return true; } catch { return false; } }

describe("REQ-11384: Turismo Asiático en hora de Malasia", () => {
  it("REQ-11384: config de reserva y directorio con Asia/Kuala_Lumpur", () => {
    expect(CONFIG_RESERVA_INICIAL.find((c) => c.proveedorId === "turismo-asiatico")!.zonaHoraria).toBe("Asia/Kuala_Lumpur");
    expect(DIRECTORIO_APROBADO.find((p) => p.id === "turismo-asiatico")!.zonaHoraria).toBe("Asia/Kuala_Lumpur");
  });
});

describe("REQ-11373: /viajes/gracias dice la verdad del folio", () => {
  const ahoraMs = Date.parse("2026-12-12T12:00:00.000Z");
  const o = { lang: "es", ahoraMs, tarjetaFalta: false, intento: 0, volver: "/viajes/x/y", folio: "SOL-20261212-ABCD" };
  const e = (pago: EstadoFolio["pago"], confirmarAntesDe: string | null = null): EstadoFolio => ({ pago, confirmarAntesDe });
  it("REQ-11373: retenida → monto, no es cobro, antes de cuándo y sin cargo si no hay lugar", () => {
    const v = vistaGracias(e({ estado: "held", centavos: 4_500_000, checkoutUrl: null, expiraMs: null }, "domingo, 13 de diciembre, 06:00 (hora del centro de México)"), o)!;
    expect(v.kind).toBe("retenida");
    expect(v.lineas).toEqual(["Retuvimos MXN $45,000 en tu tarjeta; no es un cobro.", "Te confirmamos antes del domingo, 13 de diciembre, 06:00 (hora del centro de México).", "Si no hay lugar, liberamos la retención sin cargo."]);
  });
  it("REQ-11373: sin retención (cancelada en Stripe) → «Falta tu tarjeta» con el checkout vigente para reintentar", () => {
    const v = vistaGracias(e({ estado: "pending", centavos: 1, checkoutUrl: "https://checkout.stripe.com/c/pay/x", expiraMs: ahoraMs + 3_600_000 }), { ...o, tarjetaFalta: true })!;
    expect(v).toMatchObject({ kind: "sin_tarjeta", titulo: "Falta tu tarjeta", boton: { href: "https://checkout.stripe.com/c/pay/x", label: "Agregar mi tarjeta" } });
    const vencida = vistaGracias(e({ estado: "expired", centavos: 1, checkoutUrl: "https://checkout.stripe.com/c/pay/x", expiraMs: ahoraMs - 1 }), o)!;
    expect(vencida).toMatchObject({ kind: "sin_tarjeta", boton: { href: "/viajes/x/y", label: "Volver a enviar mi solicitud" } });
  });
  it("REQ-11373: el aviso de Stripe aún no llega → «Confirmando tu tarjeta…» con recarga; tras 8 intentos, «Falta tu tarjeta»", () => {
    const p = { estado: "pending", centavos: 1, checkoutUrl: null, expiraMs: null };
    expect(vistaGracias(e(p), o)).toMatchObject({ kind: "confirmando", siguiente: "/viajes/gracias?folio=SOL-20261212-ABCD&n=1" });
    expect(vistaGracias(e(p), { ...o, intento: intentoDe("8") })!.kind).toBe("sin_tarjeta");
    expect(vistaGracias(e(null), o)).toBeNull();
    expect(vistaGracias(e({ ...p, estado: "paid" }), o)).toBeNull();
  });
  it("REQ-11373: en inglés", () => {
    expect(vistaGracias(e({ estado: "held", centavos: 100_00, checkoutUrl: null, expiraMs: null }), { ...o, lang: "en" })!.lineas[0]).toBe("We placed a hold of MXN $100 on your card; it's not a charge.");
  });
});

describe("REQ-11373, REQ-11380, REQ-11383: fechas para el viajero en hora del centro de México", () => {
  it("REQ-11380: la retención vence a los 7 días", () => {
    expect(fechaLimiteRetencion("2026-12-11T12:00:00.000Z", "es")).toBe("viernes, 18 de diciembre");
  });
  it("REQ-11383: con corte, el corte; sin corte, retención − 24 h", () => {
    expect(confirmarAntesDeIso({ corteAt: "2026-12-13T12:00:00.000Z", heldAt: "2026-12-11T12:00:00.000Z" })).toBe("2026-12-13T12:00:00.000Z");
    expect(confirmarAntesDeIso({ heldAt: "2026-12-11T12:00:00.000Z" })).toBe("2026-12-17T12:00:00.000Z");
    expect(fechaHoraCliente("2026-12-13T12:00:00.000Z", "es")).toBe("domingo, 13 de diciembre, 06:00 (hora del centro de México)");
  });
});

describe("REQ-11372: la política aceptada en texto", () => {
  it("REQ-10915: el comprobante lleva la política que vio en la ficha (Big Bus gratis hasta 24 h, Exotic con su día de colchón), no la fila del import", () => {
    const texto = (raw: unknown, agencyId: string) => politicaEnTexto(politicaAceptada(raw, { tripId: "x", agencyId }), "es");
    expect(texto('{"type":"none","tiers":[]}', "cmw1i6ny60000psp7qpewtc21")).toEqual(["Cancelación gratuita hasta 24 h antes."]);
    expect(texto('{"type":"custom","tiers":[{"daysBefore":29,"refundPct":100},{"daysBefore":0,"refundPct":0}]}', "ag-exe")).toEqual(["30 días antes o más: 100 % de reembolso.", "Menos de 30 días antes: sin reembolso."]);
    expect(texto(null, "ag-exe")).toEqual([]);
  });
  it("REQ-11372: estándar, sin reembolso, tramos y nota", () => {
    expect(politicaEnTexto('{"type":"standard"}', "es")).toEqual(["Cancelación gratuita hasta 24 h antes."]);
    expect(politicaEnTexto({ type: "none" }, "en")).toEqual(["Non-refundable."]);
    expect(politicaEnTexto({ type: "tiers", tiers: [{ daysBefore: 30, refundPct: 90 }], note: "Hoteles según cada hotel." }, "es"))
      .toEqual(["Hoteles según cada hotel."]); // REQ-11835: con nota, solo la nota, igual que la ficha
    expect(politicaEnTexto("x", "es")).toEqual([]);
  });
  it("REQ-11835: Gran Lujo no lista porcentajes (acuerdo v6, cl. 4.1) y la nota sale en el idioma de la compra", () => {
    const tramos = { type: "custom", tiers: [{ daysBefore: 46, refundPct: 100 }, { daysBefore: 30, refundPct: 90 }, { daysBefore: 0, refundPct: 0 }] };
    const lujo = politicaAceptada(tramos, { tripId: "fch-fch-l01", agencyId: "ag-fch" });
    expect(politicaEnTexto(lujo, "es").join(" ")).toMatch(/^La devolución depende.*por escrito/);
    expect(politicaEnTexto(lujo, "en").join(" ")).toMatch(/^Your refund depends.*in writing/);
    expect(politicaEnTexto(politicaAceptada(tramos, { tripId: "fch-fch-r1", agencyId: "ag-fch" }), "es")).toHaveLength(4); // 3 tramos + la excepción de REQ-12393
  });
});
