// REQ-11835: cancelación de Tangol según su acuerdo (cl. 5.1) y las notas del proveedor. npx vitest run src/tangol/lib/cancelacion-respaldo.test.ts
import { describe, expect, it } from "vitest";
import { singleCancellation } from "@/ficha/lib/cancellation";
import { politicaTangol, plazoTangol, textoPoliticaTangol } from "./cancelacion-respaldo";

describe("REQ-11835: plazo sin cargo de Tangol", () => {
  it("REQ-11835: nunca menos de las 24 h del acuerdo; si la API pide más, manda la API", () => {
    expect([0, null, 10, 24, 48, 99].map((h) => plazoTangol(1, h))).toEqual([24, 24, 24, 24, 48, 99]);
  });
  it("REQ-11835: la nota del proveedor manda cuando es más estricta", () => {
    expect(plazoTangol(48, 99)).toBeNull(); // no admite cancelaciones
    expect(plazoTangol(1745, 24)).toBeNull(); // solo devuelve el 50 %
    expect(plazoTangol(1679, 48)).toBe(15 * 24);
    expect(plazoTangol(795, 24)).toBe(72);
  });
  it("REQ-11835: el texto guardado nunca se lee como «gratis» en un tour no reembolsable", () => {
    expect(textoPoliticaTangol(48, "Términos Generales")).toBe("Esta experiencia no es reembolsable.");
    expect(singleCancellation({ structuredHours: [null], text: textoPoliticaTangol(1745, "Gratuita") }).hours).toBeNull();
    expect(textoPoliticaTangol(1679, null)).toBe("15 días antes o más: 100 % de reembolso. De 14 a 7 días antes: 50 % de reembolso. Menos de 7 días antes: sin reembolso.");
    expect(textoPoliticaTangol(1745, null)).toBe("1 día antes o más: 50 % de reembolso. Menos de 1 día antes: sin reembolso.");
    expect(textoPoliticaTangol(1, "Gratis Hasta 48hs Antes")).toBe("Gratis Hasta 48hs Antes");
    expect(politicaTangol(1)).toBeNull();
  });
});
