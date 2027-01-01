// REQ-12494 (INC-045): una ficha pausada (borrador en producción) no puede quedarse en la lista del humo.
// npx vitest run src/ops/lib/smoke-pausados.test.ts
// Al reactivar Turismo Asiático se devuelve la ficha a las listas y se quita de aquí.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const PAUSADAS = ["tas-my-c07-001"];

describe("REQ-12494: el humo no pide fichas pausadas", () => {
  it("REQ-12494: ni pages.json ni capturas.json piden una ficha pausada", () => {
    for (const f of ["tests/smoke/pages.json", "tests/smoke/capturas.json"]) {
      for (const id of PAUSADAS) expect(readFileSync(f, "utf8"), f).not.toContain(id);
    }
  });
});
