import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { placeNamesMap, withPlaceNames } from "./place-names";

// Reporte de D1 del 18-12-2026 (run 50211107857): la página del índice del catálogo (`loadCatalog`) lee 4,890 filas
// por cada 1,000 tours (Tour + traducción + ciudad + país + clasificación) × 1,193 = 5.8 M/día. Ciudad y país eran
// una búsqueda por fila (~2,000 de las 4,890); hay 1,207 ciudades y 188 países en total.
describe("REQ-11454: nombres de ciudad y país del índice del catálogo leídos una vez por armado", () => {
  it("REQ-11454: arma el mapa id → traducciones y descarta filas sin id", () => {
    const m = placeNamesMap([{ id: 1, translations: '{"es":"Roma"}' }, { id: "2", translations: null }, { translations: "x" }]);
    expect(m.get(1)).toBe('{"es":"Roma"}');
    expect(m.get(2)).toBeNull();
    expect(m.size).toBe(2);
  });
  it("REQ-11454: pone cityTr y countryTr en cada fila igual que el JOIN (null si no hay ciudad o país)", () => {
    const cities = placeNamesMap([{ id: 7, translations: '{"es":"Lima"}' }]);
    const countries = placeNamesMap([{ id: 3, translations: '{"es":"Perú"}' }]);
    const rows = withPlaceNames([{ id: "a", cityId: 7, countryId: 3 }, { id: "b", cityId: 99, countryId: null }], cities, countries);
    expect(rows[0]).toMatchObject({ id: "a", cityTr: '{"es":"Lima"}', countryTr: '{"es":"Perú"}' });
    expect(rows[1]).toMatchObject({ id: "b", cityTr: null, countryTr: null });
  });
  it("REQ-11454: la consulta por página del catálogo ya no une City ni Country", () => {
    const src = readFileSync("src/catalog/snapshot.ts", "utf8");
    expect(src).not.toMatch(/LEFT JOIN City c/);
    expect(src).not.toMatch(/LEFT JOIN Country co/);
    expect(src).toMatch(/withPlaceNames\(/);
  });
});
