/** REQ-11571 (reemplaza la excepción FREETOUR de REQ-170/REQ-11458): solo «Desde», también en FREETOUR; sin «aprox.» ni «≈». */
import { describe, expect, it } from "vitest";
import { tourPriceLabel, cardPrice as listPrice } from "./price-label";
import { cardPrice } from "./experience-card";

const rates = { USD: 18.5, EUR: 20.37, date: "05/11/2026" };
const LANGS = ["es", "en", "pt", "fr", "it", "de"];

describe("REQ-11571: FREETOUR sin «aprox.» (Adri, 18-12: «veo aún el aprox, ¿por qué no lo has quitado?»)", () => {
  it("REQ-11571: pesos arriba y el euro del proveedor abajo, como los demás proveedores; sin el 3 % (cobra FREETOUR)", () => {
    const l = tourPriceLabel(25, "EUR", rates, "es", { providerId: "freetour" })!;
    expect(l.main).toBe("MXN $510");
    expect(l.approx).toBe("Equivale a €25 EUR");
    expect(l.note).toContain("Se cobra en EUR"); // D4: aviso del cobro en EUR y comisiones del banco
    expect(cardPrice({ free: false, label: l }, "es")).toEqual({ text: "Desde MXN $510", free: false, sub: "Equivale a €25 EUR" });
    expect(listPrice({ kind: "paid", isFreeTour: false, price: 25, currency: "EUR", providerId: "freetour" }, rates).main).toBe("Desde MXN $510");
  });

  it("REQ-11571: en ningún idioma sale «aprox.», «approx.», «env.», «circa», «ca.» ni «≈»", () => {
    for (const lang of LANGS) {
      const l = tourPriceLabel(25, "EUR", rates, lang, { providerId: "freetour" })!;
      const card = cardPrice({ free: false, label: l }, lang)!;
      expect(`${card.text} ${card.sub ?? ""} ${l.main} ${l.approx ?? ""}`).not.toMatch(/aprox|approx|\benv\.|circa|\bca\.|≈/i);
    }
  });

  it("REQ-11571: sin tipo de cambio queda solo EUR, con la nota del cobro", () => {
    expect(tourPriceLabel(25, "EUR", null, "es", { providerId: "freetour" })).toMatchObject({ main: "EUR €25", approx: null });
  });
});
