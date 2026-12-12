import { describe, it, expect } from "vitest";
import { decidirGestion, type EntradaGestion, type PagoGestion } from "./gestion";

const ahora = new Date("2026-12-11T00:00:00Z");
const pago = (status: string, amountCentavos = 10_000): PagoGestion => ({ id: `pay_${status}`, status, amountCentavos, paymentIntent: `pi_${status}`, stripeSessionId: `cs_${status}` });
const base = (o: Partial<EntradaGestion> = {}): EntradaGestion => ({
  accion: "cancelar",
  solicitud: { id: "r1", ref: "SOL-1", status: "paid", date: "2027-01-10", endDate: null, time: "09:00", tripTitle: "Tour" },
  pagos: [], politica: { type: "standard", tiers: [] }, reservaApi: null, ahora, dinero: true, ...o,
});

describe("decidirGestion", () => {
  it("REQ-11192: cerrada o sin política no se ejecuta", () => {
    expect(decidirGestion(base({ solicitud: { ...base().solicitud, status: "closed" } }))).toMatchObject({ ok: false, code: "cerrada" });
    expect(decidirGestion(base({ politica: null }))).toMatchObject({ ok: false, code: "sin_politica" });
  });

  it("REQ-11192: reserva hecha en el sistema del operador (API) la ejecuta el equipo; si fue rechazada, no estorba", () => {
    expect(decidirGestion(base({ reservaApi: { provider: "tangol", status: "CONFIRMED" } }))).toMatchObject({ ok: false, code: "proveedor_api" });
    expect(decidirGestion(base({ reservaApi: { provider: "tangol", status: "REJECTED" }, retencionOfrecida: true }))).toMatchObject({ ok: true });
  });

  it("REQ-11347: CONFIRM_FAILED de Tangol es reserva viva (Tangol sí confirmó): la ejecuta el equipo, para cancelar y para cambiar fecha", () => {
    const viva = { provider: "tangol", status: "CONFIRM_FAILED" };
    expect(decidirGestion(base({ reservaApi: viva, retencionOfrecida: true }))).toMatchObject({ ok: false, code: "proveedor_api" });
    expect(decidirGestion(base({ reservaApi: viva, accion: "cambiar_fecha", nuevaFecha: "2027-01-15" }))).toMatchObject({ ok: false, code: "proveedor_api" });
    // Otros proveedores conservan la regla anterior.
    expect(decidirGestion(base({ reservaApi: { provider: "bigbus-octo", status: "CONFIRM_FAILED" }, retencionOfrecida: true }))).toMatchObject({ ok: true });
  });

  it("REQ-11192: cambio de fecha dentro del plazo gratis, y recorre la fecha de fin", () => {
    const p = decidirGestion(base({ accion: "cambiar_fecha", nuevaFecha: "2027-01-15", solicitud: { ...base().solicitud, endDate: "2027-01-12" } }));
    expect(p).toMatchObject({ ok: true, tipo: "cambiar_fecha", fecha: "2027-01-15", hora: "09:00", endDate: "2027-01-17", confirmada: true });
  });

  it("REQ-11192: cambio fuera del plazo gratis no procede (términos del proveedor)", () => {
    const p = decidirGestion(base({ accion: "cambiar_fecha", nuevaFecha: "2027-01-15", solicitud: { ...base().solicitud, date: "2026-12-11", time: "12:00" } }));
    expect(p).toMatchObject({ ok: false, code: "no_procede" });
  });

  it("REQ-11192: nueva fecha inválida, a menos de 24 h o igual", () => {
    expect(decidirGestion(base({ accion: "cambiar_fecha", nuevaFecha: "15/01/2027" }))).toMatchObject({ ok: false, code: "invalido" });
    expect(decidirGestion(base({ accion: "cambiar_fecha", nuevaFecha: "2026-12-11" }))).toMatchObject({ ok: false, code: "invalido" });
    expect(decidirGestion(base({ accion: "cambiar_fecha", nuevaFecha: "2027-01-10" }))).toMatchObject({ ok: false, code: "invalido" });
  });

  it("REQ-11192: antes de cancelar, la retención (cambio sin costo) si los términos la dan", () => {
    const p = decidirGestion(base({ pagos: [pago("held")] }));
    expect(p).toMatchObject({ ok: false, code: "retencion" });
    if (!p.ok) expect(p.motivo).toMatch(/cambiar de fecha sin costo/);
  });

  it("REQ-11193: retención en tarjeta se libera sola con AGENTE_DINERO_ON; apagada, la autoriza el equipo", () => {
    const on = decidirGestion(base({ solicitud: { ...base().solicitud, status: "held" }, pagos: [pago("held"), pago("pending")], retencionOfrecida: true }));
    expect(on).toMatchObject({ ok: true, tipo: "cancelar", reembolsar: [], confirmada: false });
    if (on.ok && on.tipo === "cancelar") { expect(on.liberar.map((p) => p.id)).toEqual(["pay_held"]); expect(on.expirar.map((p) => p.id)).toEqual(["pay_pending"]); }
    expect(decidirGestion(base({ pagos: [pago("held")], retencionOfrecida: true, dinero: false }))).toMatchObject({ ok: false, code: "needs_po" });
  });

  it("REQ-11213: con cobro, Mila cancela y pide la devolución al proveedor; nunca reembolsa aquí, ni con poAprobado", () => {
    for (const poAprobado of [false, true]) {
      const p = decidirGestion(base({ pagos: [pago("paid", 10_000)], retencionOfrecida: true, poAprobado }));
      expect(p).toMatchObject({ ok: true, tipo: "cancelar", reembolsar: [], devolucion: { pct: 100 } });
      if (p.ok) expect(p.mensaje).toMatch(/en cuanto el operador la regrese, y por el monto que regrese/);
    }
  });

  it("REQ-11192: política por tramos: 50 % sin ofrecer cambio gratis (no lo dan los términos)", () => {
    const politica = { type: "custom" as const, tiers: [{ daysBefore: 60, refundPct: 100 }, { daysBefore: 7, refundPct: 50 }] };
    const p = decidirGestion(base({ politica, pagos: [pago("paid", 9_999)] }));
    // REQ-11213: el % de los términos solo se le pide al proveedor; no se calcula un reembolso.
    expect(p).toMatchObject({ ok: true, tipo: "cancelar", reembolsar: [], devolucion: { pct: 50 } });
  });

  it("REQ-11192: no reembolsable: explica; si acepta sin reembolso, se cancela sin mover dinero", () => {
    const politica = { type: "none" as const, tiers: [] };
    expect(decidirGestion(base({ politica, pagos: [pago("paid")] }))).toMatchObject({ ok: false, code: "no_procede" });
    const p = decidirGestion(base({ politica, pagos: [pago("paid")], aceptaSinReembolso: true }));
    expect(p).toMatchObject({ ok: true, tipo: "cancelar", reembolsar: [], liberar: [], devolucion: { pct: 0 } });
    if (p.ok) expect(p.mensaje).toMatch(/no tiene devolución/);
  });

  it("REQ-11192: sin pagos, cancelar solo cierra la solicitud", () => {
    const p = decidirGestion(base({ solicitud: { ...base().solicitud, status: "quoted" }, retencionOfrecida: true, dinero: false }));
    expect(p).toMatchObject({ ok: true, tipo: "cancelar", liberar: [], reembolsar: [], expirar: [] });
  });
});

describe("decidirGestion (revisión)", () => {
  it("REQ-11213: cancelar con cobro no depende de AGENTE_DINERO_ON (esa es para liberar retenciones)", () => {
    const p = decidirGestion(base({ pagos: [pago("paid", 10_000)], retencionOfrecida: true, dinero: false }));
    expect(p).toMatchObject({ ok: true, tipo: "cancelar", reembolsar: [] });
  });
  it("REQ-11192: sin reembolso, el % reportado es 0", () => {
    const p = decidirGestion(base({ solicitud: { ...base().solicitud, status: "quoted" }, retencionOfrecida: true }));
    expect(p).toMatchObject({ ok: true, tipo: "cancelar", reembolsoPct: 0 });
  });
});
