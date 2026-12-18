/**
 * REQ-11454: nombres de ciudad y país del índice del catálogo, leídos UNA vez por armado (1,207 ciudades y 188 países)
 * en vez de una búsqueda por cada tour en cada página (~2,000 de las ~4,890 filas leídas por página de 1,000 tours).
 * Puro: recibe las filas ya leídas.
 */
export type PlaceNames = Map<number, unknown>;

// REQ-11454
export function placeNamesMap(rows: Record<string, unknown>[]): PlaceNames {
  const m: PlaceNames = new Map();
  for (const r of rows) {
    const id = Number(r.id);
    if (r.id == null || !Number.isFinite(id)) continue;
    m.set(id, r.translations ?? null);
  }
  return m;
}

/** Igual que el LEFT JOIN de antes: `cityTr`/`countryTr` con las traducciones crudas, o null si no hay. */
// REQ-11454
export function withPlaceNames<R extends Record<string, unknown>>(rows: R[], cities: PlaceNames, countries: PlaceNames): (R & { cityTr: unknown; countryTr: unknown })[] {
  const pick = (m: PlaceNames, id: unknown) => (id == null ? null : m.get(Number(id)) ?? null);
  return rows.map((r) => ({ ...r, cityTr: pick(cities, r.cityId), countryTr: pick(countries, r.countryId) }));
}
