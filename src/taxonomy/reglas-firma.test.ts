import { describe, expect, it } from "vitest";
import { REGLAS_FIRMA } from "./lib/reglas-firma";
import { calcularFirmaReglas } from "./reglas-firma-fs";

describe("REQ-10676: la firma de las reglas del clasificador está al día", () => {
  it("REQ-11444 / REQ-10676: REGLAS_FIRMA coincide con el código y los datos de src/taxonomy (si falla: npx tsx src/scripts/firma-taxonomia.ts)", () => {
    expect(REGLAS_FIRMA).toBe(calcularFirmaReglas());
  });
});
