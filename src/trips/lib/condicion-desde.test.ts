import { describe, expect, it } from "vitest";
import { condicionDelDesde, textoCondicion } from "./condicion-desde";

const op = (name: string, adult: number) => ({ name, adult });

describe("REQ-11967: el «desde» de un privado dice para cuántos es", () => {
  it("REQ-11967: el menor es del grupo más grande", () => {
    expect(condicionDelDesde([op("Privado en español · 2 viajeros", 291), op("Privado en español · 5 viajeros", 117)], 117)).toEqual({ viajeros: "5" });
    expect(condicionDelDesde([op("Privado · 2 a 3 viajeros", 6039), op("Privado · 6 a 9 viajeros", 4507)], 4507)).toEqual({ viajeros: "6–9" });
    expect(textoCondicion({ viajeros: "5" }, "es")).toBe("Desde: precio por persona en grupo de 5 viajeros");
  });
  it("REQ-11967: si todas cuestan lo mismo o el nombre no dice, no se agrega nada", () => {
    expect(condicionDelDesde([op("2 viajeros", 100), op("5 viajeros", 100)], 100)).toBeNull();
    expect(condicionDelDesde([op("Regular", 100), op("Gran lujo", 150)], 100)).toBeNull();
  });
});

describe("REQ-11968: el «desde» por temporada dice de cuál es", () => {
  it("REQ-11968: Extime bicitaxi: el menor es el de verano 2027", () => {
    const c = condicionDelDesde([op("Grupo privado de 1 a 2 personas · invierno 2026-27", 159), op("Grupo privado de 1 a 2 personas · verano 2027", 149)], 149);
    expect(c).not.toBeNull();
    expect(textoCondicion(c!, "es")).toBe("Desde: precio de verano 2027");
  });
});
