// npx vitest run src/ficha/lib/season-label.test.ts
import { describe, expect, it } from "vitest";
import { parseSeasonMonths, seasonLabel } from "./season-label";

describe("REQ-11434: temporada en Datos clave, como Tangol y Civitatis, sin inventar", () => {
  it("REQ-11434: los 12 meses → «Todo el año» (296 de 357 tours reales)", () => {
    expect(seasonLabel([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], "es")).toBe("Todo el año");
    expect(seasonLabel([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], "en")).toBe("All year round");
  });
  it("REQ-11434: meses seguidos → «De julio a septiembre»; si cruzan de año, «De noviembre a abril»", () => {
    expect(seasonLabel([7, 8, 9], "es")).toBe("De julio a septiembre");
    expect(seasonLabel([1, 2, 3, 4, 11, 12], "es")).toBe("De noviembre a abril");
    expect(seasonLabel([1, 2, 3, 4, 11, 12], "en")).toBe("November to April");
    expect(seasonLabel([1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12], "es")).toBe("De julio a mayo");
    expect(seasonLabel([9, 10], "de")).toBe("September bis Oktober");
  });
  it("REQ-11434: un mes → su nombre; meses sueltos → lista con «y»", () => {
    expect(seasonLabel([12], "es")).toBe("Diciembre");
    expect(seasonLabel([1, 3, 5], "es")).toBe("Enero, marzo y mayo");
    expect(seasonLabel([1, 3, 5], "fr")).toBe("Janvier, mars et mai");
  });
  it("REQ-11434: sin meses válidos → null (la fila no sale)", () => {
    expect(seasonLabel([], "es")).toBeNull();
    expect(seasonLabel(null, "es")).toBeNull();
    expect(seasonLabel([0, 13, 2.5], "es")).toBeNull();
  });
  it("REQ-11434: la columna se lee como texto JSON o arreglo; basura → []", () => {
    expect(parseSeasonMonths("[9,7,8,8]")).toEqual([7, 8, 9]);
    expect(parseSeasonMonths([12])).toEqual([12]);
    expect(parseSeasonMonths("todo el año")).toEqual([]);
    expect(parseSeasonMonths(null)).toEqual([]);
  });
});
