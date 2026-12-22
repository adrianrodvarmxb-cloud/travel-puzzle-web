// REQ-11717: las lecciones viven solo en el repo privado (este repo es público).
// npx vitest run src/ops/lecciones-privadas.test.ts
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";

describe("REQ-11717: lecciones fuera del repo público", () => {
  it("REQ-11717: docs/lecciones.md no existe aquí", () => {
    expect(existsSync("docs/lecciones.md")).toBe(false);
  });

  it("REQ-11717: CLAUDE.md manda a leerlas y agregarlas en travel-puzzle-privado", () => {
    expect(readFileSync("CLAUDE.md", "utf8")).toContain("`travel-puzzle-privado/docs/lecciones.md`");
  });
});
