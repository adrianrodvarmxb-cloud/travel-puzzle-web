// REQ-11213: el reembolso del gestor solo por lo que devolvió el proveedor. npx vitest run src/agente/reembolso.test.ts
import { describe, it, expect } from "vitest";
import { ejecutarReembolso, type ReembolsoDeps } from "./reembolso";
import { SIN_LIQUIDACION, type Liquidacion } from "./lib/devolucion";

const s = { ref: "SOL-1", tripTitle: "Tour", email: "a@b.mx", firstName: "Ana" };
const pagos = [{ id: "p1", status: "paid", amountCentavos: 10_000, paymentIntent: "pi_1" }];
const liq = (o: Partial<Liquidacion>): Liquidacion => ({ ...SIN_LIQUIDACION, ...o });
function fakes(fail = false) {
  const log: string[] = [];
  const d: ReembolsoDeps = {
    refund: async (pi, c, k) => { if (fail) throw new Error("boom"); log.push(`refund ${pi} ${c} ${k}`); },
    markPayment: async (id, a, b) => { log.push(`mark ${id} ${a}>${b}`); return true; },
    sumarReembolsado: async (antes, c) => { log.push(`sumar ${antes}+${c}`); return true; },
    sendCustomer: async (m) => { log.push(`cliente ${m.subject}`); },
    sendTeam: async (m) => { log.push(`equipo ${m.subject}`); },
  };
  return { d, log };
}

describe("REQ-11213: ejecutarReembolso", () => {
  it("REQ-11213: sin devolución del proveedor no toca Stripe", async () => {
    const { d, log } = fakes();
    expect(await ejecutarReembolso(s, pagos, liq({ estado: "devolucion_pedida" }), d)).toMatchObject({ ok: false, code: "sin_devolucion" });
    expect(log).toEqual([]);
  });
  it("REQ-11213: reembolsa solo lo devuelto, lo anota y avisa", async () => {
    const { d, log } = fakes();
    expect(await ejecutarReembolso(s, pagos, liq({ estado: "devuelto", devueltoCentavos: 6_000 }), d)).toEqual({ ok: true, centavos: 6_000 });
    expect(log).toEqual(["refund pi_1 6000 refund_p1_0", "sumar 0+6000", "cliente Reembolso de tu reserva SOL-1", "equipo Reembolso hecho SOL-1"]);
  });
  it("REQ-11213: si devolvió todo, el pago queda reembolsado", async () => {
    const { d, log } = fakes();
    await ejecutarReembolso(s, pagos, liq({ estado: "devuelto", devueltoCentavos: 10_000 }), d);
    expect(log).toContain("mark p1 paid>refunded");
  });
  it("REQ-11213: si Stripe falla, avisa y no anota nada", async () => {
    const { d, log } = fakes(true);
    expect(await ejecutarReembolso(s, pagos, liq({ estado: "devuelto", devueltoCentavos: 6_000 }), d)).toMatchObject({ ok: false, code: "stripe_error" });
    expect(log).toEqual(["equipo Reembolso incompleto SOL-1"]);
  });
});

describe("REQ-11404: reembolso total en plazo sin cargo", () => {
  it("REQ-11404: en plazo reembolsa el total cobrado y el correo dice «el total de lo que pagaste»", async () => {
    const { d, log } = fakes();
    const textos: string[] = [];
    d.sendCustomer = async (m) => { textos.push(m.text); };
    d.sendTeam = async (m) => { textos.push(m.text); };
    expect(await ejecutarReembolso(s, pagos, liq({ estado: "devuelto", devueltoCentavos: 9_400 }), d, { totalEnPlazo: true })).toEqual({ ok: true, centavos: 10_000 });
    expect(log).toEqual(["refund pi_1 10000 refund_p1_0", "mark p1 paid>refunded", "sumar 0+10000"]);
    expect(textos[0]).toMatch(/el total de lo que pagaste, \$100\.00 MXN/);
    expect(textos[1]).toMatch(/total cobrado.*plazo sin cargo.*devolvió \$94\.00 MXN/);
  });
  it("REQ-11404: sin la casilla, igual que antes (solo lo devuelto)", async () => {
    const { d, log } = fakes();
    expect(await ejecutarReembolso(s, pagos, liq({ estado: "devuelto", devueltoCentavos: 9_400 }), d)).toEqual({ ok: true, centavos: 9_400 });
    expect(log[0]).toBe("refund pi_1 9400 refund_p1_0");
  });
});
