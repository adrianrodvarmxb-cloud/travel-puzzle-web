import { describe, expect, it } from "vitest";
import { cancellationSummary, cancellationTag } from "./cancellation";
import { completeTripBlockView } from "./cross-sell-view";

const OTROS = ["pt", "fr", "de", "it"] as const;
const EN = { tag: "Free cancellation up to 24 h", sum: "Free cancellation up to 24 h before departure.", completa: "Complete your trip" };

describe("REQ-11427: la ficha no cae a inglés en pt, fr, de ni it", () => {
  it.each(OTROS)("REQ-11427: cancelación (etiqueta y resumen) en %s", (lang) => {
    expect(cancellationTag(24, lang)).not.toBe(EN.tag);
    expect(cancellationSummary(24, lang)).not.toBe(EN.sum);
    expect(cancellationTag(96, lang)).toMatch(/4/);
  });
  it("REQ-11427: «Completa tu viaje» en francés y alemán", () => {
    const card = { id: "x", title: "Bus", href: "/x", provider: "bigbus" };
    expect(completeTripBlockView({ id: "a", provider: "extime", lang: "fr", country: { code: "AR", name: "Argentina" } }, [card], null)?.heading).toBe("Complétez votre voyage");
    expect(completeTripBlockView({ id: "a", provider: "extime", lang: "de", country: { code: "AR", name: "Argentina" } }, [card], null)?.heading).not.toBe(EN.completa);
  });
  it("REQ-11427: español e inglés siguen igual", () => {
    expect(cancellationTag(24, "es")).toBe("Cancelación gratis hasta 24 h");
    expect(cancellationTag(24, "en")).toBe(EN.tag);
  });
});
