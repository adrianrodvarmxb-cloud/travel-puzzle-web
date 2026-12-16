import { describe, expect, it } from "vitest";
import { aboutContent } from "./content";
import { publicStats } from "./public-stats";
import { homeCopy } from "@/home/lib/copy";

// REQ-1521
describe("REQ-1521: /nosotros y el inicio sin la calificación ni el conteo de reseñas de la agencia", () => {
  it("REQ-1521: las cifras de /nosotros descartan calificación y reseñas aunque lleguen", () => {
    const out = publicStats({ tours: 100, cities: 10, countries: 5, rating: 4.8, reviews: 8078 });
    expect(Object.keys(out).sort()).toEqual(["cities", "countries", "tours"]);
  });

  it("REQ-1521: el texto de /nosotros y del inicio (es y en) no trae 4.8 ni 8,078", () => {
    for (const lang of ["es", "en"]) {
      const texto = JSON.stringify(aboutContent(lang)) + JSON.stringify(homeCopy(lang));
      expect(texto).not.toMatch(/\b4[.,]8\b/);
      expect(texto).not.toMatch(/8[,.]?078/);
    }
  });
});
