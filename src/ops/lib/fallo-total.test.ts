import { describe, it, expect } from "vitest";
import { falloTotal } from "./fallo-total";

describe("REQ-11996: una corrida donde todo falla no termina en verde", () => {
  it("REQ-11996: errores y nada logrado es fallo total", () => {
    expect(falloTotal(0, ["a: 500"])).toBe(true);
  });
  it("REQ-11996: un error parcial o sin errores no lo es", () => {
    expect(falloTotal(1, ["b: 500"])).toBe(false);
    expect(falloTotal(0, [])).toBe(false);
  });
});
