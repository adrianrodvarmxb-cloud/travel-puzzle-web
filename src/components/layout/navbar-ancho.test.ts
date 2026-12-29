import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("REQ-12440: el encabezado no se desborda en celular", () => {
  it("REQ-12440: el botón de menú no tiene margen negativo a la derecha", () => {
    const fuente = readFileSync("src/components/layout/Navbar.tsx", "utf8");
    expect(fuente).toMatch(/md:hidden -my-0\.5 -ml-0\.5 p-2\.5/);
    expect(fuente).not.toMatch(/md:hidden -m-0\.5/);
  });
});
