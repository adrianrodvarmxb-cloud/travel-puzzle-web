import { describe, expect, it } from "vitest";
import { planCobro, avisoAntesDeCobrar, botonPago, cargoGuardaTarjeta } from "./cobro";
import type { CartItem } from "./item";

const pieza = (o: Partial<CartItem>): CartItem => ({
  id: "x", type: "tour", providerId: "tangol", externalId: "1", mode: "api", cityCode: "BUE", date: "2027-02-10",
  people: { adults: 2, children: 0 }, price: { amount: 100, currency: "USD" }, status: "in_cart",
  cancellationPolicy: { freeUntilHours: 24, text: "Cancelación gratis hasta 24 h antes" }, chargedBy: "Tangol", ...o,
});
const deps = { puedeCobrar: (p: string) => p === "tangol" || p === "travelpuzzle", cobraElProveedor: (p: string) => p === "freetour" };

describe("REQ-11701: cobro del carrito, tarjeta una vez y un toque por pieza", () => {
  it("REQ-11701: separa lo que cobra Travel Puzzle, lo que cobra el proveedor con su enlace y lo de afiliado", () => {
    const cart = { id: "c", items: [
      pieza({ id: "t1" }),
      pieza({ id: "v1", providerId: "travelpuzzle", mode: "request" }),
      pieza({ id: "f1", providerId: "freetour" }),
      pieza({ id: "a1", providerId: "airalo", mode: "deeplink", type: "esim" }),
    ] };
    const p = planCobro(cart, deps);
    expect(p.travelPuzzle.map((i) => i.id)).toEqual(["t1", "v1"]);
    expect(p.proveedor.map((i) => i.id)).toEqual(["f1"]);
    expect(p.afiliado.map((i) => i.id)).toEqual(["a1"]);
    expect(p.bloqueadas).toEqual([]);
  });

  it("REQ-11701: sin alta para cobrar (candado de publicación) la pieza no se cobra: queda bloqueada con su motivo", () => {
    const p = planCobro({ id: "c", items: [pieza({ id: "h1", providerId: "hotelbeds" })] }, deps);
    expect(p.travelPuzzle).toEqual([]);
    expect(p.bloqueadas).toEqual([{ itemId: "h1", motivo: "sin_alta_para_cobrar" }]);
  });

  it("REQ-11701: no se cobra lo que cuesta 0, lo ya confirmado ni lo cancelado", () => {
    const p = planCobro({ id: "c", items: [
      pieza({ id: "g", price: { amount: 0, currency: "USD" } }), pieza({ id: "ok", status: "confirmed" }), pieza({ id: "no", status: "cancelled" }),
    ] }, deps);
    expect([...p.travelPuzzle, ...p.proveedor, ...p.afiliado, ...p.bloqueadas]).toEqual([]);
  });

  it("REQ-11701: el seguro nunca se cobra en el carrito (solo enlace de afiliado, REQ-107)", () => {
    expect(planCobro({ id: "c", items: [pieza({ id: "s", type: "insurance", mode: "deeplink", providerId: "seguro" })] }, deps).afiliado.map((i) => i.id)).toEqual(["s"]);
    expect(planCobro({ id: "c", items: [pieza({ id: "s", type: "insurance", mode: "api", providerId: "tangol" })] }, deps).bloqueadas)
      .toEqual([{ itemId: "s", motivo: "seguro_solo_enlace" }]);
  });

  it("REQ-11701: el aviso antes de cobrar trae monto, quién opera y la política de cancelación de esa pieza", () => {
    expect(avisoAntesDeCobrar(pieza({}))).toEqual({ monto: { amount: 100, currency: "USD" }, opera: "Tangol", cancelacion: "Cancelación gratis hasta 24 h antes" });
  });

  it("REQ-11701: con tarjeta guardada el botón es de un toque con sus últimos 4; sin ella, pago normal con la casilla para guardarla", () => {
    expect(botonPago({ marca: "visa", ultimos4: "4242" })).toEqual({ kind: "un_toque", marca: "visa", ultimos4: "4242" });
    expect(botonPago(null)).toEqual({ kind: "pago", ofreceGuardar: true });
    expect(botonPago({ marca: "visa", ultimos4: "42a2" })).toEqual({ kind: "pago", ofreceGuardar: true });
  });

  it("REQ-11701: la tarjeta se guarda solo si el cliente marcó la casilla (permiso explícito, D15)", () => {
    expect(cargoGuardaTarjeta({ guardarMarcado: true })).toBe(true);
    expect(cargoGuardaTarjeta({ guardarMarcado: false })).toBe(false);
    expect(cargoGuardaTarjeta({})).toBe(false);
  });
});
