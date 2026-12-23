// REQ-12229: cada regla de docs/reglas-permanentes.md conserva su prueba activa.
// npx vitest run src/ops/reglas-permanentes.test.ts
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";

const doc = readFileSync("docs/reglas-permanentes.md", "utf8");
const pruebas = [...doc.matchAll(/`(src\/[^`]+\.test\.ts)`/g)].map((m) => m[1]).filter((p) => !p.endsWith("reglas-permanentes.test.ts"));

describe("REQ-12229: las reglas permanentes siguen cuidadas", () => {
  it("REQ-12229: hay reglas listadas", () => expect(pruebas.length).toBeGreaterThanOrEqual(9));

  it.each(pruebas)("REQ-12229: %s existe y no está desactivada", (ruta) => {
    expect(existsSync(ruta)).toBe(true);
    expect(readFileSync(ruta, "utf8")).not.toMatch(/\b(describe|it|test)\.(skip|only|todo)\b|\bx(it|describe)\(/);
  });
});
