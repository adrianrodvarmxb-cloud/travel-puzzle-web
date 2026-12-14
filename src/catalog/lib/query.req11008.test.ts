// REQ-11008 (lote 03). npx vitest run src/catalog/lib/query.req11008-l03.test.ts
import { describe, expect, it } from "vitest";
import { queryCatalog, toEntry } from "./query";

const AHORA = new Date("2026-12-13T12:00:00Z");
const fila = (id: string, providerId: string | null, idiomas: string[], fechas: string[]) => ({
  id, providerId, cityId: 1, countryId: 1, categoryId: 2, priceValue: 10, reviewsNumber: 1,
  title: `Tour ${id}`, guideLanguages: JSON.stringify(idiomas), departureDates: JSON.stringify(fechas),
  departuresSyncedAt: "2026-12-13T06:00:00Z", createdAt: "2026-11-02T00:00:00Z", updatedAt: "2026-11-02T00:00:00Z",
});

// REQ-10637
describe("REQ-10637: Tangol, FREETOUR y el resto de proveedores entran en los filtros de idioma y fecha", () => {
  const entradas = [
    fila("ft-1", null, ["es", "en"], ["2026-12-20"]), // sin proveedor = FREETOUR
    fila("tg-1", "tangol", ["es"], ["2026-12-20", "2026-12-21"]),
    fila("ee-1", "exotic-escapes", ["es", "en"], ["2026-12-20"]),
    fila("bb-1", "big-bus-tours", ["en"], ["2026-12-21"]),
  ].map((r) => toEntry(r, "es", AHORA));

  it("REQ-10637: filtrar por idioma del guía devuelve los productos de cualquier proveedor con ese idioma", () => {
    const es = queryCatalog(entradas, { guideLanguage: "es" }, { limit: 100 }, AHORA.getTime());
    expect(new Set(es.ids)).toEqual(new Set(["ft-1", "tg-1", "ee-1"]));
    const en = queryCatalog(entradas, { guideLanguage: "en" }, { limit: 100 }, AHORA.getTime());
    expect(new Set(en.ids)).toEqual(new Set(["ft-1", "ee-1", "bb-1"]));
  });

  it("REQ-10637: filtrar por fecha devuelve los productos de cualquier proveedor con salida ese día", () => {
    const d20 = queryCatalog(entradas, { date: "2026-12-20" }, { limit: 100 }, AHORA.getTime());
    expect(new Set(d20.ids)).toEqual(new Set(["ft-1", "tg-1", "ee-1"]));
    const d21 = queryCatalog(entradas, { date: "2026-12-21", guideLanguage: "es" }, { limit: 100 }, AHORA.getTime());
    expect(d21.ids).toEqual(["tg-1"]);
  });
});
