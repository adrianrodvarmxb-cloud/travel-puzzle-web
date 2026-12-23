import { describe, expect, it } from "vitest";
import { ADICIONALES } from "./adicionales";

describe("adicionales para Mila", () => {
  it("REQ-12287: Holafly va con su liga y su código", () => {
    const h = ADICIONALES.opciones.find((o) => o.nombre === "Holafly");
    expect(h?.enlace).toBe("https://holafly.sjv.io/yZ70B3");
    expect(h?.detalle).toContain("TRAVELPUZZLE");
  });
  it("REQ-12287: todas las opciones llevan liga https", () => {
    for (const o of ADICIONALES.opciones) expect(o.enlace).toMatch(/^https:\/\//);
  });
});
