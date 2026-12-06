import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

describe("REQ-11101: sin restos del enlace firmado en /admin/resenas", () => {
  it("REQ-11101: no quedan variables sin efecto (ok, exp, sig) ni la rama del enlace vencido", () => {
    const src = readFileSync("src/app/admin/resenas/page.tsx", "utf8");
    expect(src).not.toMatch(/const (ok|exp|sig) =/);
    expect(src).not.toContain("El enlace venció");
  });
});
