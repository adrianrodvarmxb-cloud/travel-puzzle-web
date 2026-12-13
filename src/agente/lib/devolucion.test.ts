// REQ-11212 / REQ-11213: etapas del dinero y regla «solo lo que devuelva el proveedor». npx vitest run src/agente/lib/devolucion.test.ts
import { describe, it, expect } from "vitest";
import { etapaDinero, decidirReembolso, aplicarAccionProveedor, enPlazoSugerido, TEXTO_ETAPA, SIN_LIQUIDACION, type Liquidacion, type PagoDinero } from "./devolucion";

const pago = (status: string, amountCentavos = 10_000, id = "p1"): PagoDinero => ({ id, status, amountCentavos, paymentIntent: `pi_${id}` });
const liq = (o: Partial<Liquidacion>): Liquidacion => ({ ...SIN_LIQUIDACION, ...o });
const ahora = new Date("2026-12-11T06:00:00Z");

describe("REQ-11212: etapa del dinero que ve Mila", () => {
  it("REQ-11212: sin pago, retención, cobrado y pagado al proveedor", () => {
    expect(etapaDinero([pago("pending")], null)).toBe("sin_pago");
    expect(etapaDinero([pago("held")], null)).toBe("retencion");
    expect(etapaDinero([pago("paid")], null)).toBe("cobrado");
    expect(etapaDinero([pago("paid")], liq({ estado: "pagado" }))).toBe("pagado_al_proveedor");
  });
  it("REQ-11212: devolución pedida, devuelta, sin devolución y reembolsada", () => {
    expect(etapaDinero([pago("paid")], liq({ estado: "devolucion_pedida" }))).toBe("devolucion_pedida");
    expect(etapaDinero([pago("paid")], liq({ estado: "devuelto", devueltoCentavos: 6_000 }))).toBe("devuelto");
    expect(etapaDinero([pago("paid")], liq({ estado: "sin_devolucion" }))).toBe("sin_devolucion");
    expect(etapaDinero([pago("paid")], liq({ estado: "devuelto", devueltoCentavos: 6_000, reembolsadoCentavos: 6_000 }))).toBe("reembolsado");
  });
});

describe("REQ-11213: el reembolso nunca pasa de lo que devolvió el proveedor", () => {
  it("REQ-11213: sin devolución registrada no hay reembolso, aunque esté pagado o pedido", () => {
    for (const estado of ["sin_pagar", "pagado", "devolucion_pedida", "sin_devolucion"] as const) {
      expect(decidirReembolso([pago("paid")], liq({ estado }))).toMatchObject({ ok: false, code: "sin_devolucion" });
    }
    expect(decidirReembolso([pago("paid")], null)).toMatchObject({ ok: false, code: "sin_devolucion" });
  });
  it("REQ-11213: reembolsa exactamente lo devuelto, repartido entre los pagos cobrados", () => {
    const r = decidirReembolso([pago("paid", 5_000, "a"), pago("paid", 5_000, "b")], liq({ estado: "devuelto", devueltoCentavos: 7_000 }));
    expect(r).toMatchObject({ ok: true, centavos: 7_000 });
    if (r.ok) expect(r.partes.map((p) => [p.pago.id, p.centavos, p.completo])).toEqual([["a", 5_000, true], ["b", 2_000, false]]);
  });
  it("REQ-11213: descuenta lo ya reembolsado y no repite", () => {
    const pagos = [pago("paid", 5_000, "a"), pago("paid", 5_000, "b")];
    const r = decidirReembolso(pagos, liq({ estado: "devuelto", devueltoCentavos: 8_000, reembolsadoCentavos: 6_000 }));
    expect(r).toMatchObject({ ok: true, centavos: 2_000 });
    if (r.ok) expect(r.partes.map((p) => [p.pago.id, p.centavos])).toEqual([["b", 2_000]]);
    expect(decidirReembolso(pagos, liq({ estado: "devuelto", devueltoCentavos: 8_000, reembolsadoCentavos: 8_000 }))).toMatchObject({ ok: false, code: "ya_reembolsado" });
  });
  it("REQ-11213: nunca más de lo cobrado", () => {
    expect(decidirReembolso([pago("paid", 3_000)], liq({ estado: "devuelto", devueltoCentavos: 9_000 }))).toMatchObject({ ok: true, centavos: 3_000 });
  });
});

describe("REQ-11212: lo que marca el PO en el gestor", () => {
  it("REQ-11212: pagado, devolución pedida y devuelto con monto", () => {
    const a = aplicarAccionProveedor(null, { accion: "pagado", nota: "tarjeta" }, 10_000, ahora);
    expect(a).toMatchObject({ ok: true, liq: { estado: "pagado", pagadoEn: ahora.toISOString() } });
    const b = aplicarAccionProveedor(a.ok ? a.liq : null, { accion: "devuelto", centavos: 6_000 }, 10_000, ahora);
    expect(b).toMatchObject({ ok: true, liq: { estado: "devuelto", devueltoCentavos: 6_000, pagadoEn: ahora.toISOString() } });
  });
  it("REQ-11212: el monto devuelto no puede ser 0, mayor que lo cobrado ni menor que lo ya reembolsado", () => {
    expect(aplicarAccionProveedor(null, { accion: "devuelto", centavos: 0 }, 10_000, ahora)).toMatchObject({ ok: false });
    expect(aplicarAccionProveedor(null, { accion: "devuelto", centavos: 10_001 }, 10_000, ahora)).toMatchObject({ ok: false });
    expect(aplicarAccionProveedor(liq({ estado: "devuelto", devueltoCentavos: 5_000, reembolsadoCentavos: 5_000 }), { accion: "devuelto", centavos: 4_000 }, 10_000, ahora)).toMatchObject({ ok: false });
  });
  it("REQ-11212: con un reembolso hecho solo se corrige el monto devuelto", () => {
    expect(aplicarAccionProveedor(liq({ estado: "devuelto", devueltoCentavos: 5_000, reembolsadoCentavos: 5_000 }), { accion: "sin_pagar" }, 10_000, ahora)).toMatchObject({ ok: false });
  });
});

// REQ-11404 (PO, 13-12-2026 20:21 UTC, opción A «Todo lo que pagó, en pesos»): cancelación dentro del plazo sin cargo →
// el PO puede reembolsar el total cobrado en MXN aunque el proveedor devuelva un poco menos; fuera de plazo, la regla general.
describe("REQ-11404: reembolso total en plazo sin cargo", () => {
  it("REQ-11404: en plazo, reembolsa el total cobrado aunque el proveedor devolviera menos", () => {
    const pagos = [pago("paid", 5_000, "a"), pago("paid", 5_000, "b")];
    const r = decidirReembolso(pagos, liq({ estado: "devuelto", devueltoCentavos: 9_400 }), { totalEnPlazo: true });
    expect(r).toMatchObject({ ok: true, centavos: 10_000 });
    if (r.ok) expect(r.partes.map((p) => [p.pago.id, p.centavos, p.completo])).toEqual([["a", 5_000, true], ["b", 5_000, true]]);
  });
  it("REQ-11404: fuera de plazo (sin la casilla), el tope sigue siendo lo que devolvió el proveedor", () => {
    expect(decidirReembolso([pago("paid")], liq({ estado: "devuelto", devueltoCentavos: 9_400 }))).toMatchObject({ ok: true, centavos: 9_400 });
    expect(decidirReembolso([pago("paid")], liq({ estado: "devuelto", devueltoCentavos: 9_400 }), { totalEnPlazo: false })).toMatchObject({ ok: true, centavos: 9_400 });
  });
  it("REQ-11404: el momento no cambia: sin devolución del proveedor no hay reembolso, ni en plazo", () => {
    for (const estado of ["sin_pagar", "pagado", "devolucion_pedida", "sin_devolucion"] as const) {
      expect(decidirReembolso([pago("paid")], liq({ estado }), { totalEnPlazo: true })).toMatchObject({ ok: false, code: "sin_devolucion" });
    }
  });
  it("REQ-11404: completa lo que falte si ya se reembolsó lo devuelto, y no repite", () => {
    const r = decidirReembolso([pago("paid")], liq({ estado: "devuelto", devueltoCentavos: 9_400, reembolsadoCentavos: 9_400 }), { totalEnPlazo: true });
    expect(r).toMatchObject({ ok: true, centavos: 600 });
    expect(decidirReembolso([pago("paid")], liq({ estado: "devuelto", devueltoCentavos: 9_400, reembolsadoCentavos: 10_000 }), { totalEnPlazo: true })).toMatchObject({ ok: false, code: "ya_reembolsado" });
    expect(etapaDinero([pago("paid")], liq({ estado: "devuelto", devueltoCentavos: 9_400, reembolsadoCentavos: 10_000 }))).toBe("reembolsado");
  });
  it("REQ-11404: se sugiere en plazo solo si la reserva por API quedó cancelada con el operador (solo se cancela dentro de su plazo)", () => {
    expect(enPlazoSugerido({ provider: "tangol", status: "CANCELLED" })).toBe(true);
    expect(enPlazoSugerido({ provider: "bigbus-octo", status: "CANCELLED" })).toBe(true);
    for (const status of ["CONFIRMED", "CANCELLING", "REJECTED", "EXPIRED", "CONFIRM_FAILED", "RELEASED"]) expect(enPlazoSugerido({ provider: "tangol", status })).toBe(false);
    expect(enPlazoSugerido(null)).toBe(false);
  });
  it("REQ-11404: lo que Mila dice con la devolución pedida ya no promete «solo el monto que regrese» en plazo", () => {
    expect(TEXTO_ETAPA.devolucion_pedida).toMatch(/dentro del plazo sin cargo, es el total de lo que pagaste, en pesos/);
  });
});
