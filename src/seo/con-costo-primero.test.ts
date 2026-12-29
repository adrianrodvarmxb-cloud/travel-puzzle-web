import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const FUENTES = ["src/destinations/lib/hub-copy.ts", "src/destinations/lib/regiones.ts", "src/destinations/lib/titulo-pais.ts", "src/seo/lib/titles.ts", "src/seo/lib/meta.ts", "src/seo/lib/robots.ts", "src/about/lib/marca.ts"];

describe("REQ-12200: con costo primero en los textos para Google, en los 6 idiomas", () => {
  it.each(FUENTES)("REQ-12200: en %s ninguna lista empieza por los free tours", (f) => {
    const malas = readFileSync(f, "utf8").split("\n").filter((l) => /free tours?(,| y| and| e| et| und) (des |the )?(tours?\b|exper|esper|visit|touren|erleb|expér)|\$\{free\}[^`]*\$\{tours\}|\[\[free,|plural\(free[^`]*plural\(tours/i.test(l));
    expect(malas).toEqual([]);
  });
});
