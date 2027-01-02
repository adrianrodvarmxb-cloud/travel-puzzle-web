import { describe, expect, it, vi } from "vitest";
import { autorizarViaje, resumenAutorizacion, type AutorizarDeps, type NuevaAutorizacion } from "./autorizar";
import type { ServerCartLine } from "./lib/server-store";

const linea = (ref: string, provider: string, amount: number | null, currency = "MXN", quote = false): ServerCartLine =>
  ({ ref, date: "2027-01-10", adults: 2, children: 0, kind: "experiencia", provider, title: `Servicio ${ref}`, quote, amount, currency, addedAt: "2026-12-21" }) as ServerCartLine;

function deps(over: Partial<AutorizarDeps> = {}) {
  const guardadas: NuevaAutorizacion[] = [];
  const crearSesion = vi.fn(async () => ({ id: "cs_1", url: "https://checkout.stripe.com/x" }));
  const d: AutorizarDeps = {
    enabled: true,
    carrito: async () => ({ id: "cart1", lines: [linea("a", "tangol", 1000), linea("b", "tangol", 50, "USD"), linea("c", "sinalta", 500), linea("d", "tangol", null, "MXN", true)] }),
    puedeCobrar: async (p) => p === "tangol",
    yaAutorizadas: async () => [],
    urlReserva: async (f) => `https://travelpuzzle.com.mx/arma-tu-viaje?autorizado=${f}&t=firma`,
    nombreProveedor: (p) => (p === "tangol" ? "Tangol" : p),
    aMxn: (a, c) => (c === "USD" ? a * 20 : a),
    montoVigente: async (l) => ({ amount: l.amount!, currency: l.currency! }),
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

/** Lo que manda el botón de una pieza: los datos del titular, la pieza y la huella de lo que vio. */
const pulsar = async (d: AutorizarDeps, idioma: "es" | "en" = "es", itemId = "a|2027-01-10") =>
  ({ nombre: "Ana", apellidos: "López", email: "a@b.mx", idioma, itemId, huella: (await resumenAutorizacion(d, "c", idioma))?.piezas.find((p) => p.itemId === itemId)?.huella ?? "x" });

describe("autorizar el viaje (dictamen 21-12-2026)", () => {
  it("REQ-11701: con CART_CHECKOUT_ON apagada responde 404 y no toca nada", async () => {
    const { d, crearSesion } = deps({ enabled: false });
    expect(await autorizarViaje(d, "c", { email: "a@b.mx" }, null)).toEqual({ status: 404, body: null });
    expect(crearSesion).not.toHaveBeenCalled();
  });

  it("REQ-11701: sin nombre, apellidos o un correo válido = 400", async () => {
    const { d } = deps();
    const b = await pulsar(d);
    for (const malo of [{ ...b, email: "no" }, { ...b, nombre: " " }, { ...b, apellidos: undefined }, { ...b, itemId: undefined }, null]) expect(await autorizarViaje(d, "c", malo, null)).toEqual({ status: 400, body: { ok: false, codigo: "datos" } });
  });

  it("REQ-11701 REQ-12398: autoriza solo la pieza de su botón, guarda la evidencia y manda a Stripe", async () => {
    const { d, guardadas, crearSesion } = deps();
    const r = await autorizarViaje(d, "c", await pulsar(d, "en"), "u1");
    expect(r).toEqual({ status: 200, body: { ok: true, url: "https://checkout.stripe.com/x", folio: "TP-20261221-AB12" } });
    const g = guardadas[0];
    expect(g.autorizacion.lineas.map((l) => [l.itemId, l.opera, l.montoMxn])).toEqual([["a|2027-01-10", "Tangol", 1000]]);
    expect(g.autorizacion.totalMxn).toBe(1000);
    expect([g.cartId, g.email, g.userId, g.stripeCustomerId, g.setupSessionId, g.idioma, g.textoVersion]).toEqual(["cart1", "a@b.mx", "u1", "cus_T1", "cs_1", "en", "2027-01-01"]);
    expect(g.titular).toEqual({ nombre: "Ana", apellidos: "López" });
    expect(g.servicios).toEqual({ "a|2027-01-10": "Servicio a" });
    expect(g.personas).toEqual({ "a|2027-01-10": { adults: 2, children: 0 } }); // lo que se le pide al prestador
    const p = (crearSesion.mock.calls[0] as unknown as [Record<string, string>])[0];
    expect([p.mode, p.customer, p["payment_intent_data[metadata][total_mxn]"]]).toEqual(["payment", "cus_T1", "1000.00"]);
    expect([p.success_url, p.locale]).toEqual(["https://travelpuzzle.com.mx/arma-tu-viaje?autorizado=TP-20261221-AB12&t=firma&nuevo=1", "en"]); // vuelve a su enlace firmado
  });

  it("REQ-12529: guarda la ruta de la ficha de la pieza sin cambiar la huella de lo autorizado", async () => {
    const con = deps({ carrito: async () => ({ id: "cart1", lines: [{ ...linea("a", "tangol", 1000), ficha: { path: "/tours/glaciar" } }] }) });
    expect((await pulsar(con.d)).huella).toBe((await pulsar(deps().d)).huella);
    await autorizarViaje(con.d, "c", await pulsar(con.d), null);
    expect(con.guardadas[0].fichas).toEqual({ "a|2027-01-10": "/tours/glaciar" });
  });

  it("REQ-11701 REQ-12398: el resumen trae solo lo que se puede pagar (con precio, sin cotizar y con alta), cada pieza con su monto, su política y su propia huella", async () => {
    const r = (await resumenAutorizacion(deps().d, "c", "es"))!;
    expect(r.piezas.map((p) => [p.itemId, p.montoMxn, p.politica])).toEqual([["a|2027-01-10", 1000, "Gratis hasta 24 h antes"], ["b|2027-01-10", 1000, "Gratis hasta 24 h antes"]]);
    expect(r.piezas[0].huella).not.toBe(r.piezas[1].huella);
    expect(await resumenAutorizacion(deps({ enabled: false }).d, "c", "es")).toBeNull();
    expect(await resumenAutorizacion(deps({ puedeCobrar: async () => false }).d, "c", "es")).toBeNull();
  });

  it("REQ-11701: condición 2, si cambió un precio, una pieza o la política desde que la vio, 409 y no se crea nada en Stripe", async () => {
    const visto = await pulsar(deps().d);
    for (const over of [{ aMxn: (a: number) => a + 1 }, { politica: async () => "Sin reembolso" }, { carrito: async () => ({ id: "cart1", lines: [linea("b", "tangol", 1000)] }) }]) {
      const { d, crearSesion } = deps(over);
      expect(await autorizarViaje(d, "c", visto, null)).toEqual({ status: 409, body: { ok: false, codigo: "cambio" } });
      expect(crearSesion).not.toHaveBeenCalled();
    }
  });

  it("REQ-11701: una pieza ya autorizada en este carrito no se vuelve a ofrecer ni a autorizar", async () => {
    const { d, guardadas } = deps({ yaAutorizadas: async () => ["a|2027-01-10"] });
    expect((await resumenAutorizacion(d, "c", "es"))!.piezas.map((p) => p.itemId)).toEqual(["b|2027-01-10"]);
    expect((await autorizarViaje(d, "c", await pulsar(d), null)).status).toBe(409);
    expect(guardadas).toHaveLength(0);
  });

  it("REQ-11701: una pieza sin política de cancelación legible no se autoriza", async () => {
    const { d, guardadas } = deps({ politica: async (l) => (l.ref === "a" ? null : "Sin reembolso.") });
    expect((await autorizarViaje(d, "c", await pulsar(d), null)).status).toBe(409);
    await autorizarViaje(d, "c", await pulsar(d, "es", "b|2027-01-10"), null);
    expect(guardadas[0].autorizacion.lineas.map((l) => [l.itemId, l.politica])).toEqual([["b|2027-01-10", "Sin reembolso"]]); // sin punto doble en los correos
  });

  it("REQ-11724: se autoriza el precio de hoy, no el guardado al agregar; sin precio vigente la pieza queda aparte", async () => {
    const { d, guardadas } = deps({ montoVigente: async (l) => (l.ref === "a" ? { amount: 1200, currency: "MXN" } : null) });
    const r = (await resumenAutorizacion(d, "c", "es"))!;
    expect([r.piezas.map((p) => [p.itemId, p.montoMxn]), r.precios]).toEqual([[["a|2027-01-10", 1200]], { "a|2027-01-10": { amount: 1200, currency: "MXN" } }]);
    await autorizarViaje(d, "c", await pulsar(d), null);
    expect(guardadas[0].autorizacion.totalMxn).toBe(1200);
  });

  it("REQ-11724: si el precio cambia entre verlo y autorizar, 409 y no se crea nada en Stripe", async () => {
    const visto = await pulsar(deps().d);
    const { d, crearSesion } = deps({ montoVigente: async () => ({ amount: 1, currency: "MXN" }) });
    expect(await autorizarViaje(d, "c", visto, null)).toEqual({ status: 409, body: { ok: false, codigo: "cambio" } });
    expect(crearSesion).not.toHaveBeenCalled();
  });

  it("REQ-11701: si nada se puede pagar en línea, 409 sin crear cliente ni sesión", async () => {
    const crearCliente = vi.fn();
    const { d, crearSesion } = deps({ puedeCobrar: async () => false, crearCliente });
    expect((await autorizarViaje(d, "c", await pulsar(d), null))).toEqual({ status: 409, body: { ok: false, codigo: "sin_piezas" } });
    expect(crearCliente).not.toHaveBeenCalled();
    expect(crearSesion).not.toHaveBeenCalled();
  });
});
