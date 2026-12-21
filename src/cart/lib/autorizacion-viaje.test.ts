import { describe, expect, it } from "vitest";
import { autorizacionViaje, puedeCobrarPieza } from "./autorizacion-viaje";
import type { CartItem } from "./item";

const pieza = (id: string, amount: number, currency = "MXN", extra: Partial<CartItem> = {}): CartItem => ({
  id, type: "tour", providerId: "tangol", externalId: `x-${id}`, mode: "api", cityCode: "BUE", date: "2027-01-10",
  people: { adults: 2 } as never, price: { amount, currency } as never, status: "pending" as never,
  cancellationPolicy: { text: "Gratis hasta 24 h antes" } as never, chargedBy: "Tangol", ...extra,
});
const aMxn = (m: { amount: number; currency: string }) => (m.currency === "USD" ? m.amount * 20 : m.amount);

describe("autorización del viaje (dictamen 21-12-2026)", () => {
  it("REQ-11701: condición 1, la lista trae cada pieza con quién opera, monto en MXN y política, y el total máximo", () => {
    const a = autorizacionViaje([pieza("a", 1000), pieza("b", 50, "USD")], aMxn);
    expect(a.lineas).toEqual([
      { itemId: "a", opera: "Tangol", providerId: "tangol", fecha: "2027-01-10", montoMxn: 1000, politica: "Gratis hasta 24 h antes" },
      { itemId: "b", opera: "Tangol", providerId: "tangol", fecha: "2027-01-10", montoMxn: 1000, politica: "Gratis hasta 24 h antes" },
    ]);
    expect(a.totalMxn).toBe(2000);
  });

  it("REQ-11701: condición 2, solo piezas de la lista, una vez cada una, por ese monto o menos", () => {
    const a = autorizacionViaje([pieza("a", 1000)], aMxn);
    expect(puedeCobrarPieza(a, { itemId: "a", montoMxn: 1000, fecha: "2027-01-10", providerId: "tangol" }, [])).toBe(true);
    expect(puedeCobrarPieza(a, { itemId: "a", montoMxn: 900, fecha: "2027-01-10", providerId: "tangol" }, [])).toBe(true);
    expect(puedeCobrarPieza(a, { itemId: "a", montoMxn: 1000.01, fecha: "2027-01-10", providerId: "tangol" }, [])).toBe(false);
    expect(puedeCobrarPieza(a, { itemId: "z", montoMxn: 10, fecha: "2027-01-10", providerId: "tangol" }, [])).toBe(false);
    expect(puedeCobrarPieza(a, { itemId: "a", montoMxn: 1000, fecha: "2027-01-10", providerId: "tangol" }, ["a"])).toBe(false);
  });

  it("REQ-11701: condición 2, cambio de fecha o de prestador pide otra autorización", () => {
    const a = autorizacionViaje([pieza("a", 1000)], aMxn);
    expect(puedeCobrarPieza(a, { itemId: "a", montoMxn: 1000, fecha: "2027-01-11", providerId: "tangol" }, [])).toBe(false);
    expect(puedeCobrarPieza(a, { itemId: "a", montoMxn: 1000, fecha: "2027-01-10", providerId: "otro" }, [])).toBe(false);
  });

  it("REQ-11701: una pieza con monto no convertible o en cero no entra a la lista", () => {
    const a = autorizacionViaje([pieza("a", 0), pieza("b", 10, "EUR")], (m) => (m.currency === "EUR" ? NaN : m.amount));
    expect(a.lineas).toEqual([]);
    expect(a.totalMxn).toBe(0);
  });
});
