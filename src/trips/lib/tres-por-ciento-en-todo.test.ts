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
const rates = { USD: 18, EUR: 20, date: "17/12/2026" };

describe("REQ-11458: «Desde» sin «aprox.» y el 3 % donde cobra Stripe", () => {
  it("REQ-11458: FREETOUR €16 → euros primero y MXN $320 abajo, sin «aprox.» ni 3 %; nota de comisiones del banco", () => {
    const l = tourPriceLabel(16, "EUR", rates, "es", { providerId: "freetour" })!;
    expect(l.main).toBe("EUR €16");
    expect(l.approx).toBe("MXN $320");
    expect(l.note).toContain("tu banco puede aplicar comisiones");
    const card = cardPrice({ free: false, label: l }, "es")!;
    expect(card.text).toBe("Desde EUR €16");
    expect(card.sub).toBe("MXN $320");
    expect(`${card.text} ${card.sub}`).not.toMatch(/aprox/i);
  });
  it("REQ-11458: Mila dice los pesos de FREETOUR sin «unos/aprox.» y con la comisión del banco", () => {
    const s = precioAgente(16, "EUR", rates, "es", { providerId: "freetour" })!;
    expect(s).toContain("equivale a $320 pesos");
    expect(s).not.toMatch(/aprox|unos/);
    expect(s).toContain("comisión");
  });
  it("REQ-11458: proveedor que cobra Stripe → pesos con el 3 % (16 × 20 × 1.03 = 329.6 → 330)", () => {
    expect(tourPriceLabel(16, "EUR", rates, "es", { providerId: "extime" })!.main).toBe("MXN $330");
    expect(optionPrice(16, "EUR", rates, "es")).toBe("EUR €16 (MXN $330)");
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
