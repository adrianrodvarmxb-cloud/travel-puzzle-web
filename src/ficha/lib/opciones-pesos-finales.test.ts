import { describe, it, expect } from "vitest";
import { optionCards } from "./practical-view";
import type { FichaOption } from "./model";

const opt = (id: string, amount: number): FichaOption => ({ id, name: `Opción ${id}`, price: { amount, currency: "USD", per: "person" }, transferIncluded: null, startTime: null });
// 1 MXN = 0.05 USD → 1 USD = 20 MXN (FIX de prueba)
const fx = { base: "MXN", date: "2026-12-17", rates: { MXN: 1, USD: 0.05, EUR: 0.045 } };

describe("REQ-11458: «Opciones y precios» en pesos finales con la moneda del proveedor", () => {
  it("REQ-11458: si cobra Stripe y hay tasas, el servidor pinta los pesos finales (+3 %) y la moneda del proveedor en la nota", () => {
    const cards = optionCards([opt("a", 45), opt("b", 90)], "es", { cobroStripe: true, fx });
    expect(cards[0].priceLabel).toMatch(/^MXN \$927 por persona$/);
    expect(cards[0].note).toMatch(/Equivale a \$45 USD/);
    expect(cards[0].note).toMatch(/Precio final en pesos/);
  });
  it("REQ-11458: sin tasas o cuando cobra el proveedor, se queda el precio del proveedor (nunca inventa pesos)", () => {
    expect(optionCards([opt("a", 45), opt("b", 90)], "es", { cobroStripe: true, fx: null })[0].priceLabel).toMatch(/USD/);
    const ft = optionCards([opt("a", 45), opt("b", 90)], "es", { cobroStripe: false, fx });
    expect(ft[0].priceLabel).toMatch(/USD/);
    expect(ft[0].note ?? null).toBeNull();
  });
});
