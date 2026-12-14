// REQ-11219 (PO, 11-12-2026): «que las guías y el blog siempre den prioridad también a las experiencias con costo».
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const guias = (readFileSync("docs/guias/agente-guias.md", "utf8").split("## Prompt")[1] ?? "");
const blog = readFileSync("docs/blog/agente-diario.md", "utf8");

describe("REQ-11219: los agentes de guías y del blog destacan primero las experiencias con costo", () => {
  it("REQ-11219: el prompt de guías lo pide dentro de cada guía, con free tours después", () => {
    expect(guias).toMatch(/Experiencias con costo primero \(REQ-11219/);
    expect(guias).toMatch(/los free tours van después de ellas/);
  });
  it("REQ-11219: el prompt del blog lo pide al elegir y enlazar fichas del catálogo", () => {
    expect(blog).toMatch(/Experiencias con costo primero \(REQ-11219/);
    expect(blog).toMatch(/un free tour solo entra después de ellas/);
  });
});

describe("REQ-11250: blog y guías dicen «free tour» con su explicación, nunca «gratis» como precio", () => {
  it("REQ-11250: ambos prompts lo piden", () => {
    for (const d of [guias, blog]) {
      expect(d).toMatch(/«Free tour», nunca «gratis» \(REQ-11250/);
      expect(d).toMatch(/reservar es gratis y al final le das al guía lo que consideres justo/);
    }
  });
});
