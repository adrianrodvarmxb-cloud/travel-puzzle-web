import { describe, expect, it } from "vitest";
import { rutaDe } from "./ruta.js";

describe("REQ-12235: una ruta rara no tumba la pasarela", () => {
  it("REQ-12235: «//» y variantes no lanzan", () => {
    for (const u of ["//", "//\\[", "///x", "", undefined]) expect(() => rutaDe(u)).not.toThrow();
  });
  it("REQ-12235: las rutas reales se reconocen igual que antes", () => {
    expect(rutaDe("/health?x=1")).toBe("/health");
    expect(rutaDe("/pasarela/freetour/")).toBe("/freetour");
    expect(rutaDe("//tangol")).toBe("/tangol");
  });
});
