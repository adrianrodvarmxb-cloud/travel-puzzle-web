import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** Textos que leen Google y los asistentes de IA, y las guías y el blog que los repiten. */
const FUENTES = [
  "src/about/lib/content.ts", "src/about/lib/marca.ts", "src/blog/content/diario.json", "src/blog/lib/i18n.ts",
  "src/destinations/content/guias.json", "src/destinations/lib/hub-copy.ts", "src/destinations/lib/preguntas-pais.ts",
  "src/destinations/lib/regiones.ts", "src/destinations/lib/titulo-pais.ts", "src/seo/lib/meta.ts", "src/seo/lib/robots.ts", "src/seo/lib/titles.ts",
];

describe("REQ-11882: los textos para Google y la IA nombran a Mila", () => {
  it("REQ-11882: ninguna fuente promete un asesor, en ningún idioma", () => {
    for (const f of FUENTES) expect(readFileSync(f, "utf8"), f).not.toMatch(/\basesor\b|travel advisor|\ban? (\w+ )*advisor\b|assessor|consultor de viagem|conseiller (de voyage|Travel|sur|hispano)|[Bb]erater\b|consulente/);
  });
});
