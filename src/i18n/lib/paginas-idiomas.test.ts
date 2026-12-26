import { describe, expect, it } from "vitest";
import { pageCopy } from "./copy";
import { contactCopy } from "@/contact/lib/copy";
import { advisorCopy } from "@/advisors/lib/copy";
import { aboutContent } from "@/about/lib/content";
import { textsOf } from "@/site/lib/vocab";

const OTROS = ["pt", "fr", "de", "it"];
const distintos = (f: (l: string) => string) => new Set(["en", ...OTROS].map(f)).size;

describe("Páginas y títulos en pt, fr, de e it", () => {
  it("REQ-11931: Contacto, Asesores y Nosotros no salen en inglés", () => {
    expect(distintos((l) => contactCopy(l).lead)).toBe(5);
    expect(distintos((l) => advisorCopy(l).lead)).toBe(5);
    expect(distintos((l) => aboutContent(l).lead)).toBe(5);
    for (const l of OTROS) {
      const en = new Set(textsOf(aboutContent("en").sections).filter((t) => t.length > 40 && !t.startsWith("https://")));
      expect(textsOf(aboutContent(l).sections).filter((t) => en.has(t))).toEqual([]);
      expect(aboutContent(l).sections.map((s) => s.id)).toEqual(aboutContent("en").sections.map((s) => s.id));
    }
  });
  it("REQ-11932: títulos de inicio y traslados en su idioma", () => {
    expect(distintos((l) => pageCopy(l).home.title)).toBe(5);
    expect(distintos((l) => pageCopy(l).home.ogTitle)).toBe(5);
    expect(distintos((l) => pageCopy(l).traslados.title)).toBe(5);
  });
  it("REQ-11873: ninguna traducción manda con un asesor; atiende Mila", () => {
    for (const l of OTROS) {
      const todo = textsOf([contactCopy(l), advisorCopy(l), aboutContent(l), pageCopy(l)]).join(" ");
      expect(todo).not.toMatch(/consultor|conseiller|beratung|consulente/i);
      expect(advisorCopy(l).h1).toMatch(/Mila/);
    }
  });
});
