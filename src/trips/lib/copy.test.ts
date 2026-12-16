import { describe, it, expect } from "vitest";
import { tripCopy } from "./copy";

describe("tripCopy", () => {
  it("los 6 idiomas tienen todas las llaves, y nunca nombran al proveedor", () => {
    const keys = Object.keys(tripCopy("es"));
    for (const l of ["es", "en", "pt", "de", "fr", "it"]) {
      expect(Object.keys(tripCopy(l))).toEqual(keys);
      expect(JSON.stringify(tripCopy(l))).not.toMatch(/freetour\.com/i);
    }
    expect(tripCopy("xx").from).toBe("From");
    expect(tripCopy("es").child(3, 11)).toBe("Niño (3–11 años)");
    for (const l of ["es", "en", "pt", "de", "fr", "it"]) {
      expect(tripCopy(l).kinds.transporte).toBeTruthy();
      expect(tripCopy(l).filterTransport).toBeTruthy();
    }
    expect(tripCopy("es").kinds.transporte).toBe("Transporte");
  });
});

describe("REQ-11428: formulario y gracias en pt/fr/it/de", () => {
  const iguales = new Set(["video", "filterFree", "filterTour", "option", "date", "email", "description", "highlights", "kinds", "difficulty", "from", "filterTransport"]);
  for (const lang of ["pt", "fr", "it", "de"]) {
    it(`REQ-11428: ${lang} no repite el inglés en el formulario y las gracias`, () => {
      const en = tripCopy("en") as unknown as Record<string, unknown>;
      const t = tripCopy(lang) as unknown as Record<string, unknown>;
      const repetidos = Object.keys(en).filter((k) => typeof en[k] === "string" && t[k] === en[k] && !iguales.has(k));
      expect(repetidos).toEqual([]);
      expect(tripCopy(lang).childAge(2)).not.toBe(tripCopy("en").childAge(2));
      expect(tripCopy(lang).cancelTier(7, 50)).toContain("50");
    });
  }
});
