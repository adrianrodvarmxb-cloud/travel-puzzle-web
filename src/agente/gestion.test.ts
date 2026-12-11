import { describe, it, expect } from "vitest";
import { ejecutarGestion, type GestionDeps } from "./gestion";
import { decidirGestion, type EntradaGestion } from "./lib/gestion";

const ahora = new Date("2026-12-11T00:00:00Z");
const s = { id: "r1", ref: "SOL-1", status: "paid", date: "2027-01-10", endDate: null, time: "09:00", tripTitle: "Tour" };
const t = { email: "a@b.mx", firstName: "Ana", notes: "" };

function fakes(fail = false) {
  const log: string[] = [];
  const d: GestionDeps = {
    updateRequest: async (id, data) => { log.push(`update ${id} ${JSON.stringify(data).slice(0, 60)}`); },
    cancelHold: async (pi) => { if (fail) throw new Error("boom"); log.push(`cancel ${pi}`); },
    refund: async (pi, c) => { if (fail) throw new Error("boom"); log.push(`refund ${pi} ${c}`); },
    expireSession: async (id) => { log.push(`expire ${id}`); },
    markPayment: async (id, from, to) => { log.push(`mark ${id} ${from}>${to}`); return true; },
    sendCustomer: async (m) => { log.push(`cliente ${m.subject}`); },
    sendTeam: async (m) => { log.push(`equipo ${m.subject}`); },
    sendProvider: async (m) => { log.push(`proveedor ${m.subject}`); },
  };
  return { d, log };
}
const plan = (o: Partial<EntradaGestion>) => {
  const p = decidirGestion({ accion: "cancelar", solicitud: s, pagos: [], politica: { type: "standard", tiers: [] }, reservaApi: null, ahora, dinero: true, retencionOfrecida: true, ...o });
  if (!p.ok) throw new Error(p.code);
  return p;
};

describe("ejecutarGestion", () => {
  it("REQ-11192: cambio de fecha: guarda la fecha y la nota, avisa al cliente, al equipo y (confirmada) al proveedor", async () => {
    const { d, log } = fakes();
    const r = await ejecutarGestion(plan({ accion: "cambiar_fecha", nuevaFecha: "2027-01-15" }), s, t, ahora, d);
    expect(r).toMatchObject({ ok: true, hecho: "cambiar_fecha" });
    expect(log[0]).toMatch(/update r1 \{"date":"2027-01-15","time":"09:00"/);
    expect(log.slice(1)).toEqual(["cliente Tu reserva SOL-1 cambió de fecha", "equipo Mila cambió la fecha de SOL-1", "proveedor Cambio de fecha · reserva SOL-1"]);
  });

  it("REQ-11193: cancelar con retención: libera con llave, marca, expira ligas pendientes y cierra", async () => {
    const { d, log } = fakes();
    const pagos = [{ id: "p1", status: "held", amountCentavos: 1400, paymentIntent: "pi_1", stripeSessionId: "cs_1" }, { id: "p2", status: "pending", amountCentavos: 1400, paymentIntent: null, stripeSessionId: "cs_2" }];
    const r = await ejecutarGestion(plan({ solicitud: { ...s, status: "held" }, pagos }), { ...s, status: "held" }, t, ahora, d);
    expect(r).toMatchObject({ ok: true, hecho: "cancelar" });
    expect(log).toContain("cancel pi_1");
    expect(log).toContain("mark p1 held>released");
    expect(log).toContain("expire cs_2");
    expect(log.some((l) => l.startsWith("update r1") && l.includes('"status":"closed"'))).toBe(true);
    expect(log.some((l) => l.startsWith("proveedor"))).toBe(false);
  });

  it("REQ-11213: con cobro no reembolsa: cierra, deja la devolución pedida y le pide al proveedor el monto", async () => {
    const { d, log } = fakes();
    const devs: string[] = [];
    d.registrarDevolucion = async (id, estado) => { devs.push(`${id} ${estado}`); };
    const avisos: string[] = [];
    d.sendTeam = async (m) => { avisos.push(m.text); };
    const prov: string[] = [];
    d.sendProvider = async (m) => { prov.push(m.text); };
    const pagos = [{ id: "p1", status: "paid", amountCentavos: 10_000, paymentIntent: "pi_1", stripeSessionId: "cs_1" }];
    const r = await ejecutarGestion(plan({ pagos, poAprobado: true }), s, t, ahora, d);
    expect(r).toMatchObject({ ok: true, hecho: "cancelar" });
    expect(log.some((l) => l.startsWith("refund"))).toBe(false);
    expect(devs).toEqual(["r1 devolucion_pedida"]);
    expect(avisos[0]).toMatch(/el reembolso al cliente sale solo por ese monto/);
    expect(prov[0]).toMatch(/el monto que devuelven y cuándo/);
  });

  it("REQ-11193: si Stripe falla, no cierra la solicitud y avisa al equipo", async () => {
    const { d, log } = fakes(true);
    const pagos = [{ id: "p1", status: "held", amountCentavos: 1400, paymentIntent: "pi_1", stripeSessionId: "cs_1" }];
    const r = await ejecutarGestion(plan({ pagos }), s, t, ahora, d);
    expect(r).toMatchObject({ ok: false, code: "stripe_error" });
    expect(log.some((l) => l.startsWith("update"))).toBe(false);
    expect(log).toContain("equipo Mila no pudo cancelar SOL-1");
  });
});

describe("ejecutarGestion (revisión)", () => {
  it("REQ-11213: si marcar la devolución falla, igual cierra y lo deja como pendiente en el aviso", async () => {
    const { d } = fakes();
    d.registrarDevolucion = async () => { throw new Error("d1"); };
    const avisos: string[] = [];
    d.sendTeam = async (m) => { avisos.push(m.text); };
    const pagos = [{ id: "p2", status: "paid", amountCentavos: 5000, paymentIntent: "pi_2", stripeSessionId: "cs_2" }];
    const r = await ejecutarGestion(plan({ pagos }), s, t, ahora, d);
    expect(r).toMatchObject({ ok: true, hecho: "cancelar" });
    expect(avisos[0]).toMatch(/PENDIENTE: marcar la devolución del proveedor/);
  });
  it("REQ-11193: si guardar el estado del pago o expirar la liga falla, igual cierra y avisa lo pendiente", async () => {
    const { d } = fakes();
    d.markPayment = async () => { throw new Error("db"); };
    d.expireSession = async () => { throw new Error("stripe"); };
    const avisos: string[] = [];
    d.sendTeam = async (m) => { avisos.push(m.text); };
    const pagos = [{ id: "p1", status: "held", amountCentavos: 1400, paymentIntent: "pi_1", stripeSessionId: "cs_1" }, { id: "p2", status: "pending", amountCentavos: 1400, paymentIntent: null, stripeSessionId: "cs_2" }];
    const r = await ejecutarGestion(plan({ solicitud: { ...s, status: "held" }, pagos }), { ...s, status: "held" }, t, ahora, d);
    expect(r).toMatchObject({ ok: true, hecho: "cancelar" });
    expect(avisos[0]).toMatch(/PENDIENTE: marcar p1 como released.*la liga de pago p2 sigue abierta/);
  });
  it("REQ-11192: si cerrar la solicitud falla tras mover dinero, no truena: avisa lo pendiente", async () => {
    const { d } = fakes();
    d.updateRequest = async () => { throw new Error("db"); };
    const avisos: string[] = [];
    d.sendTeam = async (m) => { avisos.push(m.text); };
    const pagos = [{ id: "p1", status: "held", amountCentavos: 1400, paymentIntent: "pi_1", stripeSessionId: "cs_1" }];
    const r = await ejecutarGestion(plan({ pagos }), s, t, ahora, d);
    expect(r).toMatchObject({ ok: true });
    expect(avisos[0]).toMatch(/PENDIENTE: cerrar la solicitud/);
  });
});
