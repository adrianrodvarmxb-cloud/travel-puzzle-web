// npx vitest run src/tangol/lib/season.test.ts
import { describe, expect, it } from "vitest";
import { providerCategoryText, providerPopularity, seasonMonths } from "./season";

describe("REQ-11432: meses de temporada desde ListMonths (valores reales de Tangol)", () => {
  it("REQ-11432: «07-2026,08-2026,09-2026» → [7, 8, 9]", () => {
    expect(seasonMonths(["07-2026", "08-2026", "09-2026"])).toEqual([7, 8, 9]);
  });
  it("REQ-11432: los 12 meses cruzando de año quedan como 1–12 sin repetir ni importar el año", () => {
    const lista = ["12-2026", "01-2027", "02-2027", "03-2027", "04-2027", "05-2027", "06-2027", "07-2027", "08-2027", "09-2027", "10-2027", "11-2027"];
    expect(seasonMonths(lista)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(seasonMonths(["12-2026", "12-2027"])).toEqual([12]);
  });
  it("REQ-11432: también acepta «2026-07»; lo que no es mes se ignora y sin meses es null (no se inventa)", () => {
    expect(seasonMonths(["2026-11", "13-2026", "julio", null])).toEqual([11]);
    expect(seasonMonths([])).toBeNull();
    expect(seasonMonths(null)).toBeNull();
    expect(seasonMonths("07-2026")).toBeNull();
  });
});

describe("REQ-11435: popularidad y categoría original, tal cual o null", () => {
  it("REQ-11435: Popularity entero ≥ 0; texto o negativo → null", () => {
    expect(providerPopularity(52)).toBe(52);
    expect(providerPopularity(0)).toBe(0);
    expect(providerPopularity(-1)).toBeNull();
    expect(providerPopularity("7")).toBeNull();
    expect(providerPopularity(Number.NaN)).toBeNull();
  });
  it("REQ-11435: TypeDesc/SubTypeDesc sin espacios de más; vacío → null", () => {
    expect(providerCategoryText("  Paquetes   Turisticos ")).toBe("Paquetes Turisticos");
    expect(providerCategoryText("")).toBeNull();
    expect(providerCategoryText(3)).toBeNull();
  });
});
