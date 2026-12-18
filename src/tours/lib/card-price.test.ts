import { describe, it, expect } from "vitest";
import { cardPrice } from "./price-label";

const rates = { USD: 18.5, EUR: 20.37, date: "05/11/2026" };

describe("REQ-170: tarjetas de la lista de ciudad con EUR y MXN aproximado", () => {
  it("REQ-170 REQ-11571: tour de pago: «Desde MXN $510» y «Equivale a €25 EUR» (sin «aprox.»)", () => {
    expect(cardPrice({ kind: "paid", isFreeTour: false, price: 25, currency: "EUR" }, rates)).toEqual({ main: "Desde MXN $510", approx: "Equivale a €25 EUR" });
  });
  it("REQ-170: sin tipo de cambio, solo EUR", () => {
    expect(cardPrice({ kind: "paid", isFreeTour: false, price: 25, currency: "EUR" }, null)).toEqual({ main: "Desde EUR €25", approx: null });
  });
  it("REQ-170: free tour y viaje propio quedan como hoy", () => {
    expect(cardPrice({ kind: "free", isFreeTour: true, price: 0, currency: "EUR" }, rates)).toEqual({ main: "Free tour" /* REQ-11250 */, approx: null });
    expect(cardPrice({ kind: "own", isFreeTour: false, price: 0, currency: "MXN", priceLabel: "Desde MXN $9,900" }, rates)).toEqual({ main: "Desde MXN $9,900", approx: null });
    expect(cardPrice({ kind: "own", isFreeTour: false, price: 0, currency: "MXN" }, rates)).toEqual({ main: "A cotizar", approx: null });
  });
});

describe("REQ-10510: tarjetas con precio en USD (Tangol)", () => {
  it("REQ-11211: «Desde MXN $420» final con el 3 % (cobra Stripe); sin tipo de cambio solo USD", () => {
    expect(cardPrice({ kind: "paid", isFreeTour: false, price: 22, currency: "USD" }, rates)).toEqual({ main: "Desde MXN $420", approx: "Equivale a $22 USD" });
    expect(cardPrice({ kind: "paid", isFreeTour: false, price: 22, currency: "USD" }, null)).toEqual({ main: "Desde USD $22", approx: null });
  });
  it("REQ-10510: una moneda que el sitio no convierte (ARS, la que devolvía Tangol) queda sin MXN aproximado, sin inventar", () => {
    expect(cardPrice({ kind: "paid", isFreeTour: false, price: 15158, currency: "ARS" }, rates)).toEqual({ main: "Desde ARS 15158", approx: null });
  });
});
