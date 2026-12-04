import { describe, it, expect } from "vitest";
import { L1_LIMITS } from "./l1-limits";

describe("INC-032: topes de L1 por familia (REQ-10994)", () => {
  it("REQ-10994: la familia «catalog» cabe una sola vez por isolate; las demás no llevan tope", () => {
    expect(L1_LIMITS.catalog).toBe(1);
    expect(Object.keys(L1_LIMITS)).toEqual(["catalog"]);
  });
});
