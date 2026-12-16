import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { inlineLinks } from "@/blog/lib/inline";
import { guideEnProblems, guideKey, guideProblems } from "./lib/guia";
import { sampleGuide } from "./fixtures/guias";
import { loadGuides, GUIDES_RAW } from "./guias";

const internal = (texts: string[]) => new Set(texts.flatMap((t) => inlineLinks(t)).map((l) => l.href.split(/[?#]/)[0]).filter((h) => h.startsWith("/")));
const textsOf = (g: { enBreve: string; sections: { answer: string; body: string[]; list?: string[] }[] }) => [g.enBreve, ...g.sections.flatMap((s) => [s.answer, ...s.body, ...(s.list ?? [])])];

describe("REQ-3340: versión en inglés de las guías ya publicadas (gate C1)", () => {
  const guides = loadGuides(GUIDES_RAW, () => {});

  it("REQ-3340: ninguna guía del repo se descarta al cargar", () => {
    expect(guides).toHaveLength(GUIDES_RAW.length);
  });

  it("REQ-3340: cada guía del repo tiene su versión en inglés y pasa las reglas en inglés", () => {
    const bad = guides.flatMap((g) => {
      const known = internal(textsOf(g));
      const p = guideEnProblems(g, { existing: guides, knownPaths: known });
      return p.map((x) => `${guideKey(g)}: ${x}`);
    });
    expect(bad).toEqual([]);
  });

  it("REQ-3340: la versión en inglés solo enlaza a las mismas páginas del sitio que la española", () => {
    const extra = guides.flatMap((g) => {
      if (!g.en) return [];
      const es = internal(textsOf(g));
      return [...internal(textsOf(g.en))].filter((h) => !es.has(h)).map((h) => `${guideKey(g)}: ${h}`);
    });
    expect(extra).toEqual([]);
  });
});

describe("REQ-3337: el agente diario publica cada guía también en inglés (gate B2)", () => {
  const guides = loadGuides(GUIDES_RAW, () => {});

  it("REQ-3337: cada guía del repo trae su versión en inglés y pasa el validador de REQ-3336; el prompt del Paso 7 pide `en`", () => {
    // Todas las guías publicadas en el repo (guias.json) traen `en` y pasan las reglas en inglés de REQ-3336.
    expect(GUIDES_RAW.length).toBeGreaterThan(0);
    expect(guides.filter((g) => !g.en).map(guideKey)).toEqual([]);
    const bad = guides.flatMap((g) => guideEnProblems(g, { existing: guides, knownPaths: internal(textsOf(g)) }).map((x) => `${guideKey(g)}: ${x}`));
    expect(bad).toEqual([]);
    // El validador de una guía nueva del agente la rechaza si viene sin inglés.
    const ctx = { today: "2026-11-07", existing: [], knownPaths: new Set(["/destinos/fr/paris"]), otherTerms: [] };
    expect(guideProblems(sampleGuide(), ctx).ok).toBe(true);
    const sinEn = guideProblems(sampleGuide({ en: undefined }), ctx);
    expect(sinEn.ok ? [] : sinEn.problems).toContain("falta la versión en inglés (en)");
    // El prompt del agente diario (Paso 7) y el de la tarea «Guías de ciudad» piden la versión en inglés en `en`.
    const diario = readFileSync("docs/blog/agente-diario.md", "utf8");
    const paso7 = diario.slice(diario.indexOf("## Paso 7"));
    expect(paso7).toMatch(/Cada guía va también en inglés, en su campo `en` \(gate B2, REQ-3337/);
    const tarea = readFileSync("docs/guias/agente-guias.md", "utf8");
    expect(tarea).toContain("Guías de ciudad Travel Puzzle (diaria 9:00)");
    expect(tarea).toMatch(/Cada guía va en español Y en inglés\. La versión en inglés va en el campo `en`/);
  });
});
