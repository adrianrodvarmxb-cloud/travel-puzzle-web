import { describe, expect, it, vi } from "vitest";
import { autorizarViaje, type AutorizarDeps, type NuevaAutorizacion } from "./autorizar";
import type { ServerCartLine } from "./lib/server-store";

const linea = (ref: string, provider: string, amount: number | null, currency = "MXN", quote = false): ServerCartLine =>
  ({ ref, date: "2027-01-10", adults: 2, children: 0, kind: "experiencia", provider, title: `Servicio ${ref}`, quote, amount, currency, addedAt: "2026-12-21" }) as ServerCartLine;

function deps(over: Partial<AutorizarDeps> = {}) {
  const guardadas: NuevaAutorizacion[] = [];
  const crearSesion = vi.fn(async () => ({ id: "cs_1", url: "https://checkout.stripe.com/x" }));
  const d: AutorizarDeps = {
    enabled: true,
    carrito: async () => ({ id: "cart1", lines: [linea("a", "tangol", 1000), linea("b", "tangol", 50, "USD"), linea("c", "sinalta", 500), linea("d", "tangol", null, "MXN", true)] }),
    puedeCobrar: (p) => p === "tangol",
    nombreProveedor: (p) => (p === "tangol" ? "Tangol" : p),
    aMxn: (a, c) => (c === "USD" ? a * 20 : a),
    politica: async () => "Gratis hasta 24 h antes",
    crearCliente: async () => "cus_T1",
    crearSesion,
    guardar: async (a) => { guardadas.push(a); },
    folio: () => "TP-20261221-AB12",
    baseUrl: "https://travelpuzzle.com.mx",
    ...over,
  };
  return { d, guardadas, crearSesion };
}

describe("autorizar el viaje (dictamen 21-12-2026)", () => {
  it("REQ-11701: con CART_CHECKOUT_ON apagada responde 404 y no toca nada", async () => {
    const { d, crearSesion } = deps({ enabled: false });
    expect(await autorizarViaje(d, "c", { email: "a@b.mx" }, null)).toEqual({ status: 404, body: null });
    expect(crearSesion).not.toHaveBeenCalled();
  });

  it("REQ-11701: correo inválido = 400", async () => {
    expect((await autorizarViaje(deps().d, "c", { email: "no" }, null)).status).toBe(400);
  });

  it("REQ-11701: solo autoriza piezas con precio, sin cotizar y con alta para cobrar; guarda la evidencia y manda a Stripe", async () => {
    const { d, guardadas, crearSesion } = deps();
    const r = await autorizarViaje(d, "c", { email: "a@b.mx", idioma: "en" }, "u1");
    expect(r).toEqual({ status: 200, body: { ok: true, url: "https://checkout.stripe.com/x", folio: "TP-20261221-AB12" } });
    const g = guardadas[0];
    expect(g.autorizacion.lineas.map((l) => [l.itemId, l.opera, l.montoMxn])).toEqual([["a|2027-01-10", "Tangol", 1000], ["b|2027-01-10", "Tangol", 1000]]);
    expect(g.autorizacion.totalMxn).toBe(2000);
    expect([g.cartId, g.email, g.userId, g.stripeCustomerId, g.setupSessionId, g.idioma, g.textoVersion]).toEqual(["cart1", "a@b.mx", "u1", "cus_T1", "cs_1", "en", "2026-12-21"]);
    expect(g.servicios).toEqual({ "a|2027-01-10": "Servicio a", "b|2027-01-10": "Servicio b" });
    expect(g.personas).toEqual({ "a|2027-01-10": { adults: 2, children: 0 }, "b|2027-01-10": { adults: 2, children: 0 } }); // lo que se le pide al prestador
    const p = (crearSesion.mock.calls[0] as unknown as [Record<string, string>])[0];
    expect([p.mode, p.customer, p["setup_intent_data[metadata][total_mxn]"]]).toEqual(["setup", "cus_T1", "2000.00"]);
  });

  it("REQ-11701: una pieza sin política de cancelación legible no se autoriza", async () => {
    const { d, guardadas } = deps({ politica: async (l) => (l.ref === "a" ? null : "Sin reembolso") });
    await autorizarViaje(d, "c", { email: "a@b.mx" }, null);
    expect(guardadas[0].autorizacion.lineas.map((l) => l.itemId)).toEqual(["b|2027-01-10"]);
  });

  it("REQ-11701: si nada se puede pagar en línea, 409 sin crear cliente ni sesión", async () => {
    const crearCliente = vi.fn();
    const { d, crearSesion } = deps({ puedeCobrar: () => false, crearCliente });
    expect((await autorizarViaje(d, "c", { email: "a@b.mx" }, null)).status).toBe(409);
    expect(crearCliente).not.toHaveBeenCalled();
    expect(crearSesion).not.toHaveBeenCalled();
  });
});
