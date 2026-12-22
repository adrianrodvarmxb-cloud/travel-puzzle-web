import { describe, expect, it } from "vitest";
import { FUENTES_RESENAS, fuenteResenas, puedeUsarResenas } from "./fuentes-resenas";

describe("fuentes de reseñas por proveedor", () => {
  it("REQ-11702: FREETOUR tiene permiso escrito (autorización del 7-12-2026) y fuente API", () => {
    expect(puedeUsarResenas("freetour")).toBe(true);
    expect(fuenteResenas("freetour")?.fuente).toBe("api");
    expect(fuenteResenas("freetour")?.permiso).toMatch(/autorizaciones\.md/);
  });

  it("REQ-11702: Tangol y las 8 agencias están registradas sin permiso hasta que lo den por escrito", () => {
    const sinPermiso = ["tangol", "destino-colombia", "exotic-escapes", "extime-travel", "fantastica-china", "inca-world-peru", "turismo-asiatico", "big-bus-tours", "jordan-experience"];
    for (const id of sinPermiso) {
      expect(fuenteResenas(id), id).not.toBeNull();
      expect(puedeUsarResenas(id), id).toBe(false);
    }
  });

  it("REQ-11702: un proveedor sin registro no tiene permiso (Google y Tripadvisor no están, decisión 3)", () => {
    expect(puedeUsarResenas("google")).toBe(false);
    expect(puedeUsarResenas("tripadvisor")).toBe(false);
    expect(puedeUsarResenas("")).toBe(false);
    expect(FUENTES_RESENAS.some((f) => /google|tripadvisor/i.test(f.proveedorId))).toBe(false);
  });
});
