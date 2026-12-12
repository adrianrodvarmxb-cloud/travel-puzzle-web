// REQ-11250 (PO, 11-12-2026: «no hay experiencias gratis el concepto es freetour y debe conservar la explicacion que
// definimos confirma que asi sea y asi lo se comunique en todos lo canales»).
import { describe, it, expect } from "vitest";
import { cardPrice } from "./price-label";
import { FREE_TOUR_LABEL } from "./notice";
import { otherPriceText } from "@/ficha/lib/others-input";
import { providerPriceText } from "@/ficha/lib/readers/common";
import { localPrice } from "@/ficha/lib/local-price";

const LANGS = ["es", "en", "pt", "fr", "de", "it"] as const;

describe("REQ-11250: un free tour se nombra «Free tour», nunca «Gratis» como precio", () => {
  it("REQ-11250: la etiqueta es «Free tour» en todos los idiomas", () => {
    expect(FREE_TOUR_LABEL).toBe("Free tour");
  });
  it("REQ-11250: tarjeta de ciudad, «Otras experiencias» y precio de la ficha dicen «Free tour»", () => {
    expect(cardPrice({ kind: "free", isFreeTour: true, price: 0, currency: "EUR" }, null).main).toBe("Free tour");
    for (const l of LANGS) {
      expect(otherPriceText(0, "EUR", null, l)).toBe("Free tour");
      expect(providerPriceText({ amount: 0, currency: "EUR", per: "person" } as Parameters<typeof providerPriceText>[0], l)).toBe("Free tour");
      expect(localPrice({ amount: 0, currency: "EUR", per: "person" } as Parameters<typeof localPrice>[0], { visitorCountry: "MX", fx: null, lang: l }).text).toBe("Free tour");
    }
  });
});
