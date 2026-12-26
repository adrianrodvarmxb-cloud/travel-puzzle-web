import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("REQ-12430: el encabezado no desborda a 390 px", () => {
  it("REQ-12430: el botón del menú no lleva margen negativo a la derecha (sumaba 2 px)", () => {
    const boton = readFileSync("src/components/layout/Navbar.tsx", "utf8").split("\n").find((l) => l.includes("REQ-10933: 44 px"))!;
    expect(boton).not.toMatch(/(?<![\w-])-m[xr]?-/);
    expect(boton).toContain("p-2.5");
  });
});
