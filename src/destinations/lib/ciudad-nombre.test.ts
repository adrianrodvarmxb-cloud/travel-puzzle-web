import { describe, it, expect } from "vitest";
import { nombreCiudad, ORTOGRAFIA } from "./ciudad-nombre";
import { slugify } from "./slug";

describe("REQ-11575: nombres de ciudad con su ortografía", () => {
  it("REQ-11575: corrige los casos de la revisión y de la base", () => {
    expect(nombreCiudad("Logrono")).toBe("Logroño");
    expect(nombreCiudad("Guatape")).toBe("Guatapé");
    expect(nombreCiudad("Sao Paulo")).toBe("São Paulo");
    expect(nombreCiudad("San Martin De Los Andes")).toBe("San Martín de los Andes");
    expect(nombreCiudad("Zurich")).toBe("Zúrich");
  });
  it("REQ-11575: un nombre bien escrito o desconocido no cambia", () => {
    for (const n of ["París", "Bogotá", "Madrid", "Hallstatt", ""]) expect(nombreCiudad(n)).toBe(n);
  });
  it("REQ-11575: cada corrección cambia algo (sin entradas vacías)", () => {
    for (const [a, b] of Object.entries(ORTOGRAFIA)) expect(b).not.toBe(a);
  });
  it("REQ-11575: la corrección no cambia el slug de la ciudad", () => {
    for (const n of Object.keys(ORTOGRAFIA)) expect(slugify(nombreCiudad(n))).toBe(slugify(n));
  });
});
