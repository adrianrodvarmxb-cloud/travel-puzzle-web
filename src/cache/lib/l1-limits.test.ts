import { describe, it, expect } from "vitest";
import { L1_LIMITS } from "./l1-limits";

describe("INC-032: topes de L1 por familia (REQ-10994)", () => {
  it("REQ-10994: las familias «catalog» (índice del catálogo, ~18 MB por idioma) y «destinos» (árbol, ~10 MB) caben una sola vez por isolate (y los viajes propios, REQ-11454); las demás no llevan tope", () => {
    expect(L1_LIMITS.catalog).toBe(1);
    expect(L1_LIMITS.destinos).toBe(1);
    expect(Object.keys(L1_LIMITS).sort()).toEqual(["catalog", "destinos", "tripCardSources"]); // REQ-11454
  });
});
