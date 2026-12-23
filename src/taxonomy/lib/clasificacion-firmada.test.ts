// REQ-11812: la clasificación que el PO firmó por grupos (22-12-2026, lista de dudas REQ-1252) gana sobre la regla.
// npx vitest run src/taxonomy/lib/clasificacion-firmada.test.ts
import { describe, expect, it } from "vitest";
import { DEFAULT_DICTIONARY, DEFAULT_MAPPINGS } from "@/taxonomy/data";
import { catalogTourFormat, tripFormat } from "@/tours/lib/card-format";
import { idFor } from "@/trips/lib/bulk-import";
import { FIRMA_TOURS, formatoTourFirmado } from "./clasificacion-firmada";
import { toCatalogClass } from "./publish";
import { tourToInput } from "./run-plan";
import { classify } from "./classify";

const id = (formato: string, ref: string) => FIRMA_TOURS.tours[formato][ref];
const casos = [["circuito", "94583", 25, 330], ["experiencia-unica", "90510", 25, 150], ["tour", "51936", 4, 240], ["caminata", "16484", 4, 240]] as const;

describe("REQ-11812: clasificación firmada por tour", () => {
  it("REQ-11812: los conteos son los aprobados (26, 62, 18, 6) y no incluyen los voluntariados", () => {
    const n = Object.fromEntries(Object.entries(FIRMA_TOURS.tours).map(([f, v]) => [f, Object.keys(v).length]));
    expect(n).toEqual({ circuito: 26, "experiencia-unica": 62, tour: 18, caminata: 6 });
    const refs = Object.values(FIRMA_TOURS.tours).flatMap((v) => Object.keys(v));
    for (const r of ["42984", "46107", "46108"]) expect(refs).not.toContain(r);
    expect(FIRMA_TOURS.firma).toMatch(/PO, 22-12-2026/);
  });

  it("REQ-11812: tarjeta, clasificación publicada y recálculo guardado dicen lo mismo", () => {
    for (const [formato, ref, categoryId, durationMinutes] of casos) {
      const t = { id: id(formato, ref), providerId: "freetour", categoryId, price: 100, durationMinutes, title: "Recorrido", cities: [] };
      expect(catalogTourFormat({ ...t, titles: [t.title] }), ref).toBe(formato);
      expect(toCatalogClass(t, DEFAULT_DICTIONARY, DEFAULT_MAPPINGS).formato, ref).toBe(formato);
      const fila = { ...t, priceValue: 100, titleEs: t.title, titleEn: null, briefEs: null, briefEn: null, guideLanguages: null, rating: null, reviewsNumber: 0 };
      expect(classify(tourToInput(fila), DEFAULT_DICTIONARY, DEFAULT_MAPPINGS).formato, ref).toBe(formato);
    }
  });

  it("REQ-11812: sin id firmado no cambia nada, y un free tour sigue siendo pieza libre", () => {
    expect(formatoTourFirmado("otro")).toBeNull();
    const t = { categoryId: 25, price: 100, durationMinutes: 330, titles: ["Recorrido"] };
    expect(catalogTourFormat(t)).toBe("caminata");
    expect(catalogTourFormat({ ...t, id: id("circuito", "94583"), price: 0 })).toBe("pieza-libre");
  });

  it("REQ-11812: los 9 viajes de aventura de Inca World pasan a Actividades", () => {
    for (const r of ["LIM-06", "CUS-03", "CUS-04", "CUS-05", "CUS-06", "AQP-01", "NAZ-01", "NAZ-02", "NAZ-05"]) {
      expect(tripFormat({ id: idFor("IWP", r), kind: "tour", priceFrom: 100, durationDays: 1, titles: ["Recorrido"] }), r).toBe("experiencia-unica");
    }
  });
});
