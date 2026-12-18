import { describe, it, expect } from "vitest";
import { tourPriceLabel, priceLabelsFor, cobraElProveedor } from "./price-label";

const rates = { USD: 18.5, EUR: 20.37, date: "05/11/2026" };

describe("REQ-170 (formato REEMPLAZADO por REQ-11571): precio de tour de pago de FREETOUR en pesos con su EUR, sin «aprox.»", () => {
  it("REQ-170 REQ-11571: pesos (redondeo hacia arriba) y «Equivale a» en EUR; la nota del cobro en EUR se queda (D4)", () => {
    expect(tourPriceLabel(25, "EUR", rates, "es")).toEqual({
      amount: 25, main: "MXN $510", approx: "Equivale a €25 EUR", note: "Se cobra en EUR; la conversión a pesos es aproximada y tu banco puede aplicar comisiones.",
    });
  });
  it("REQ-170: decimales y miles con idioma fijo (render determinista, INC-001)", () => {
    expect(tourPriceLabel(1234.5, "EUR", rates, "es")).toMatchObject({ main: "MXN $25,147", approx: "Equivale a €1,234.50 EUR" });
    expect(tourPriceLabel(25, "EUR", rates, "en")).toMatchObject({ main: "MXN $510" });
  });
  it("REQ-170: sin tipo de cambio queda solo EUR (sin inventar pesos), con la nota del cobro en EUR", () => {
    expect(tourPriceLabel(25, "EUR", null, "es")).toEqual({ amount: 25, main: "EUR €25", approx: null, note: "Se cobra en EUR; tu banco puede aplicar comisiones." });
  });
  it("REQ-170: free tour (precio 0) o moneda desconocida: sin etiqueta (la ficha queda como hoy)", () => {
    expect(tourPriceLabel(0, "EUR", rates, "es")).toBeNull();
    expect(tourPriceLabel(25, "GBP", rates, "es")).toBeNull();
    expect(tourPriceLabel(Number.NaN, "EUR", rates, "es")).toBeNull();
  });
});

describe("REQ-170: tarjetas de /tours y destacadas del inicio (EUR + MXN aprox., servidor)", () => {
  it("REQ-170: un mapa por id solo con los tours de pago; el free tour no lleva etiqueta", async () => {
    const { priceLabelsFor } = await import("./price-label");
    expect(priceLabelsFor([{ id: "a", price: 25, currency: "EUR" }, { id: "b", price: 0, currency: "EUR" }], rates, "es")).toEqual({
      a: { main: "MXN $510", approx: "Equivale a €25 EUR" },
    });
  });
  it("REQ-170: sin tipo de cambio, solo EUR; precio como texto (Decimal serializado) también sirve", async () => {
    const { priceLabelsFor } = await import("./price-label");
    expect(priceLabelsFor([{ id: "a", price: "12.5", currency: "EUR" }], null, "en")).toEqual({ a: { main: "EUR €12.50", approx: null } });
  });
});

describe("REQ-10510: un tour en USD (Tangol) se muestra con MXN aproximado igual que EUR, sin cambiar EUR", () => {
  it("REQ-10510: ficha: USD con el FIX de Banxico, hacia arriba al peso, y la nota no nombra al proveedor ni al neto", () => {
    // REQ-11211 (opción A): Tangol lo cobra Stripe en pesos → precio final con el 3 %, sin «aprox.» ni nota aparte.
    const l = tourPriceLabel(22, "USD", rates, "es");
    expect(l).toEqual({ amount: 22, main: "MXN $420", approx: "Equivale a $22 USD", note: "" });
    expect(JSON.stringify(l).toLowerCase()).not.toMatch(/tangol|neto|comisi/);
    expect(tourPriceLabel(22, "USD", rates, "en")?.main).toBe("MXN $420");
    expect(tourPriceLabel(22, "USD", rates, "es", { providerId: "tangol" })?.main).toBe("MXN $420");
  });
  it("REQ-10510: sin tipo de cambio, solo USD (no se inventan pesos)", () => {
    expect(tourPriceLabel(22, "USD", null, "es")).toMatchObject({ main: "USD $22", approx: null });
  });
  it("REQ-10510: EUR queda exactamente como hoy", () => {
    expect(tourPriceLabel(25, "EUR", rates, "es")).toMatchObject({ main: "MXN $510", approx: "Equivale a €25 EUR" });
  });
  it("REQ-10510: el mapa por id incluye el tour en USD junto a los de EUR", () => {
    const labels = priceLabelsFor([{ id: "t1", price: 22, currency: "USD" }, { id: "t2", price: "25", currency: "EUR" }], rates, "es");
    expect(labels.t1).toEqual({ main: "MXN $420", approx: "Equivale a $22 USD" }); // REQ-11211 + PO 16 dic
    expect(labels.t2).toEqual({ main: "MXN $510", approx: "Equivale a €25 EUR" });
  });
});

describe("REQ-11211: quién cobra decide cómo se muestra", () => {
  it("REQ-11211 REQ-11571: FREETOUR (cobra en EUR en su checkout) en pesos sin el 3 % y sin «aprox.»; otro proveedor en EUR, pesos finales con el 3 %", () => {
    expect(tourPriceLabel(25, "EUR", rates, "es", { providerId: "freetour" })).toMatchObject({ main: "MXN $510", approx: "Equivale a €25 EUR" });
    expect(tourPriceLabel(25, "EUR", rates, "es", { providerId: "extime" })).toMatchObject({ main: "MXN $525", approx: "Equivale a €25 EUR", note: "" });
    expect(cobraElProveedor("EUR")).toBe(true);
    expect(cobraElProveedor("USD")).toBe(false);
    expect(cobraElProveedor("EUR", "tangol")).toBe(false);
  });
});
