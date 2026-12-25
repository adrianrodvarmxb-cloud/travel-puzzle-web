// REQ-11835: cancelación de Tangol según su acuerdo (cl. 5.1) y las notas del proveedor. npx vitest run src/tangol/lib/cancelacion-respaldo.test.ts
import { describe, expect, it } from "vitest";
import { evaluarPolitica } from "@/agente/lib/politica";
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

describe("REQ-12344: programas de varios días con «Términos Generales»", () => {
  it("REQ-12344: el crucero de Galápagos devuelve lo que marca la sección C, en cada límite", () => {
    const p = politicaTangol(48016)!;
    const pct = (dias: number) => evaluarPolitica(p, { date: "2027-03-31", time: "11:00" }, new Date(Date.parse("2027-03-31T11:00:00-06:00") - dias * 86_400_000)).cancelar.reembolsoPct;
    expect([45, 30, 29, 21, 20, 15, 14, 9, 8, 4.2].map(pct)).toEqual([80, 80, 70, 70, 40, 40, 25, 25, 0, 0]);
  });
  it("REQ-12344: nunca es sin cargo (la cancelación en línea la ve una persona) aunque la API mande 99 h", () => {
    expect([48009, 48011, 48014, 48015, 48016, 6833].map((id) => plazoTangol(id, 99))).toEqual([null, null, null, null, null, null]);
    expect(singleCancellation({ structuredHours: [null], text: textoPoliticaTangol(48009, "Términos Generales") }).hours).toBeNull();
  });
  it("REQ-12344: la nota propia del tour sigue mandando y los pases de autobús no cambian", () => {
    expect(politicaTangol(47981)?.type).toBe("none");
    expect(plazoTangol(23180, 48)).toBe(48);
  });
});
