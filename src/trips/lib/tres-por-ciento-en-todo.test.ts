import { describe, expect, it } from "vitest";
import { tourPriceLabel } from "@/tours/lib/price-label";
import { precioAgente } from "@/agente/lib/precio";
import { optionPrice } from "./money";
import { priceStopLabel } from "@/tours/lib/price-filter";
import { fxTableFromMxn, localPrice } from "@/ficha/lib/local-price";
import { cardPrice } from "@/tours/lib/experience-card";

// REQ-11458 (Adri, 17-12-2026 18:54 UTC): «como referentes dicen solo Desde» (sin «aprox.») y «recuerda siempre agregar
// en el cálculo [de] moneda local el 3 % si aplica». El 3 % aplica cuando cobra Stripe (en pesos); FREETOUR cobra en EUR
// en su checkout: euros primero, la otra moneda abajo, sin 3 % y con el aviso de comisiones del banco (D4).
// Excepción contractual (coordinador, 17-12-2026 23:30 UTC; manda lo firmado): el punto D4 de los términos de FREETOUR
// (§6 y §7) pide mostrar la conversión como aproximada, así que FREETOUR conserva «aprox.»; la regla «solo Desde» aplica
// a todo lo que cobra Travel Puzzle con Stripe.
const rates = { USD: 18, EUR: 20, date: "17/12/2026" };

describe("REQ-11458: «Desde» sin «aprox.» y el 3 % donde cobra Stripe", () => {
  it("REQ-11458 REQ-11571: FREETOUR €16 dice «MXN $320» y «Equivale a €16 EUR», sin 3 % ni «aprox.»; nota de comisiones del banco", () => {
    const l = tourPriceLabel(16, "EUR", rates, "es", { providerId: "freetour" })!;
    expect(l.main).toBe("MXN $320");
    expect(l.approx).toBe("Equivale a €16 EUR");
    expect(l.note).toContain("tu banco puede aplicar comisiones");
    const card = cardPrice({ free: false, label: l }, "es")!;
    expect(card.text).toBe("Desde MXN $320"); // REQ-11571: como los demás proveedores
  });
  it("REQ-11458 REQ-11591: Mila dice los pesos de FREETOUR sin «unos» (no aproximados), con «Equivale a €16 EUR» y la comisión del banco", () => {
    const s = precioAgente(16, "EUR", rates, "es", { providerId: "freetour" })!;
    expect(s).toContain("MXN $320 por persona · Equivale a €16 EUR");
    expect(s).not.toContain("unos");
    expect(s).toContain("comisión");
  });
  it("REQ-11499 REQ-11458: proveedor que cobra Stripe → pesos con el 3 % (16 × 20 × 1.03 = 329.6 → 330)", () => {
    expect(tourPriceLabel(16, "EUR", rates, "es", { providerId: "extime" })!.main).toBe("MXN $330");
    expect(optionPrice(16, "EUR", rates, "es")).toBe("EUR €16 (MXN $330)");
  });
  it("REQ-11499 REQ-11458 REQ-11571: ningún proveedor lleva «aprox.», tampoco FREETOUR", () => {
    expect(JSON.stringify(tourPriceLabel(16, "EUR", rates, "es", { providerId: "freetour" })!.approx)).not.toMatch(/aprox/);
    for (const p of ["extime", "tangol", "bigbus", "exotic"]) expect(JSON.stringify(tourPriceLabel(16, "EUR", rates, "es", { providerId: p }))).not.toMatch(/aprox/);
  });
  it("REQ-11458: el filtro de precio dice los pesos con el 3 % y sin «aprox.»", () => {
    expect(priceStopLabel(100, false, 20, "es")).toBe("€100 · MXN $2,060");
  });
  it("REQ-11458: FREETOUR a un visitante de EE. UU.: dólares sin 3 % (no cobra Stripe)", () => {
    const t = fxTableFromMxn({ USD: 18, EUR: 20, date: "17/12/2026" });
    // €100 → USD: 100 × 20 / 18 = 111.11 → 112
    expect(localPrice({ amount: 100, currency: "EUR", per: "person" }, { visitorCountry: "US", fx: t, lang: "es", providerId: "freetour" } as never).shown.amount).toBe(112);
  });
});
