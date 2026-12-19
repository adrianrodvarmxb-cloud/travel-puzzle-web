import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { homeCopy } from "@/home/lib/copy";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const LANGS = ["es", "en", "pt", "fr", "de", "it"] as const;

describe("REQ-11605: marca + look tech, ola 3 (secciones del inicio)", () => {
  it("REQ-11605: los encabezados de sección no pintan la etiqueta mono numerada (oculta de forma reversible)", () => {
    const h = read("src/components/home/v2/SectionHeading.tsx");
    expect(h).toMatch(/const SHOW_SECTION_EYEBROW = false/);
    expect(h).toMatch(/\{SHOW_SECTION_EYEBROW && <p/);
    expect(h).toMatch(/<h2 className="font-display[^"]*font-semibold/);
    const r = read("src/components/home/v2/HomeReviews.tsx");
    expect(r).toMatch(/\{SHOW_SECTION_EYEBROW && <p[^>]*>\{c\.reviewsEyebrow\}/);
  });
  it("REQ-11605: los enlaces del inicio no llevan flecha «→» en los 6 idiomas", () => {
    for (const l of LANGS) {
      const c = homeCopy(l);
      expect(c.destAllPlain, l).not.toMatch(/→/);
      expect(c.destAll("10"), l).not.toMatch(/→/);
    }
    expect(read("src/components/home/v2/FeaturedTours.tsx")).not.toMatch(/\{c\.seeAll\} →/);
    expect(read("src/components/home/v2/ExpertCta.tsx")).not.toMatch(/\{c\.expertCta\} →/);
  });
});
