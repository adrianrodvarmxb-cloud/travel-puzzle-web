import { describe, it, expect } from "vitest";
import { piezaCopy, PRIMERA_PIEZA_EDITORIAL as E } from "./primera-pieza-copy";
import { faqJsonLd } from "@/seo/lib/jsonld";

const all = [...E.blocks.flatMap((b) => [b.title, ...b.body]), ...E.faq.flatMap((x) => [x.q, x.a])].join(" ");

describe("REQ-11062: texto propio de La Primera Pieza", () => {
  it("REQ-11062: tres bloques propios (qué es, cuánto dar al guía, cómo funciona)", () => {
    expect(E.blocks.map((b) => b.title)).toEqual(["¿Qué es Pieza libre?", "¿Cuánto le doy al guía?", "Cómo funciona"]);
  });
  it("REQ-11062: sin palabras prohibidas por la línea de Mila ni montos de propina inventados", () => {
    expect(all).not.toMatch(/\b(miles|reales|mejores)\b/i);
    expect(all).not.toMatch(/\d+\s*(%|€|eur|usd|mxn|pesos|euros|d[oó]lares)/i);
    expect(all).not.toMatch(/\$\s*\d/);
  });
  it("REQ-11062: no nombra a FREETOUR ni se presenta como operador (cumplimiento C3/C6)", () => {
    expect(all).not.toMatch(/freetour/i);
    expect(all).not.toMatch(/operad[oa] por travel puzzle/i);
  });
  it("REQ-11062: FAQPage válida (3 a 5 preguntas visibles)", () => {
    const ld = faqJsonLd(E.faq);
    expect(ld).not.toBeNull();
    expect((ld as { mainEntity: unknown[] }).mainEntity).toHaveLength(E.faq.length);
  });
});

describe("REQ-11062: la página pinta el texto propio y deja las tarjetas fuera de los fragmentos", () => {
  const page = require("node:fs").readFileSync("src/app/la-primera-pieza/page.tsx", "utf8") as string;
  it("REQ-11062: las tarjetas de tours van dentro de data-nosnippet", () => {
    expect(page).toMatch(/<div data-nosnippet="">\s*\{p\.groups\.map/);
  });
  it("REQ-11062: los bloques y las preguntas visibles salen del mismo texto que la FAQPage", () => {
    // REQ-11930: se pinta piezaCopy(idioma); en español es el mismo texto de la FAQPage.
    expect(page).toContain("c.blocks.map");
    expect(page).toContain("c.faq.map");
    expect(piezaCopy("es")).toMatchObject(E);
  });
});
