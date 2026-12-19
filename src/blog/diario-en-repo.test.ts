import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DIARIO_POSTS } from "./content";
import { parsePost } from "./lib/schema";
import { dailyEnProblems, dailyLangProblems } from "./lib/diario-en";

describe("REQ-3340: versión en inglés de las entradas ya publicadas del blog (gate C1)", () => {
  const posts = DIARIO_POSTS.map((p) => { const r = parsePost(p); if (!r.ok) throw new Error(r.error); return r.post; });

  it("REQ-3340: cada entrada del blog diario tiene su versión en inglés y pasa las reglas en inglés", () => {
    const bad = posts.flatMap((p) => dailyEnProblems(p, posts).map((x) => `${p.slug}: ${x}`));
    expect(bad).toEqual([]);
  });

  it("REQ-3340: ninguna entrada publicada queda sin versión en inglés", () => {
    expect(posts.filter((p) => !p.draft && !p.en).map((p) => p.slug)).toEqual([]);
  });
});

describe("REQ-3339: el prompt del agente diario pide la versión en inglés", () => {
  it("REQ-3339: docs/blog/agente-diario.md exige el campo `en` con sus reglas", async () => {
    const { readFileSync } = await import("node:fs");
    const prompt = readFileSync("docs/blog/agente-diario.md", "utf8");
    expect(prompt).toMatch(/Versión en inglés \(gate B2, REQ-3339; obligatoria\)/);
    expect(prompt).toMatch(/«In short»/);
    expect(prompt).toMatch(/Free Puzzle/);
  });
});

// REQ-11647 (reemplaza el criterio de REQ-11522; regla tokens de Adri 18-12-2026): sale en los idiomas listos y el resto se completa después.
describe("REQ-11647: pt, fr, de e it se completan después, sin perderse", () => {
  const posts = DIARIO_POSTS.map((p) => { const r = parsePost(p); if (!r.ok) throw new Error(r.error); return r.post; });
  const LANGS = ["pt", "fr", "de", "it"] as const;
  const pub = posts.filter((p) => !p.draft);

  it("REQ-11647: cada traducción que ya existe en pt, fr, de o it pasa sus reglas", () => {
    const bad = pub.flatMap((p) => LANGS.filter((l) => p[l]).flatMap((l) => dailyLangProblems(p, posts, l).map((x) => `${p.slug}: ${x}`)));
    expect(bad).toEqual([]);
  });

  it("REQ-11647: lo que falta está registrado en docs/blog/idiomas-pendientes.json, ni más ni menos", () => {
    const falta: Record<string, string[]> = {};
    for (const p of pub) { const m = LANGS.filter((l) => !p[l]); if (m.length) falta[p.slug] = [...m]; }
    expect(JSON.parse(readFileSync("docs/blog/idiomas-pendientes.json", "utf8"))).toEqual(falta);
  });
});
