/**
 * Regla de indexación de ciudades y países (decisión del PO, 5 nov 2026). Pura: el sync calcula y guarda
 * el estado; el render solo lo lee. Nunca se bloquea nada en robots.txt: lo que no cumple va con noindex.
 */
export const INDEX_MIN_TOURS = 3;
export const GUIDE_MIN_WORDS = 300;
export const NOINDEX_AFTER_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

export function wordCount(text: string | null | undefined): number {
  const t = (text ?? "").trim();
  return t ? t.split(/\s+/).length : 0;
}

/**
 * La guía es el campo editorial propio de Travel Puzzle (`City.guide`, nunca texto de FREETOUR).
 * `indexableTours`: tours activos de proveedores con permiso de indexar (`indexableProvider`, REQ-830). Sin el dato
 * vale `activeTours` (la regla de REQ-089 tal cual).
 */
export interface CityRuleInput { activeTours: number; indexableTours?: number; guide: string | null }

/**
 * REQ-1200 / REQ-1201 (PO, 7 nov 2026, 06:17, opciones (b) + (c); reemplaza el conteo de REQ-089/REQ-407):
 * - (b) ≥3 tours indexables, o ≥1 indexable + guía propia de ≥300 palabras;
 * - (c) guía propia de ≥300 palabras con cualquier tour activo (aunque sean solo de FREETOUR): su contenido
 *   indexable es 100 % nuestro y las tarjetas de FREETOUR se siguen viendo.
 * Como (c) cubre «≥1 indexable + guía», la regla queda: página con guía ≥300, o ≥3 indexables.
 * Revertir al llegar el permiso: quitar `freetour: false` de PROVIDER_INDEXABLE (indexableTours = activeTours).
 */
// REQ-089 REQ-1200 REQ-1201
export function cityMeetsRule({ activeTours, indexableTours = activeTours, guide }: CityRuleInput): boolean {
  if (activeTours < 1) return false;
  if (wordCount(guide) >= GUIDE_MIN_WORDS) return true;
  return Math.min(indexableTours, activeTours) >= INDEX_MIN_TOURS;
}

/**
 * REQ-11687 (PO, 19-12-2026, decisión 3 de 5, opción 2): una ficha con ≥10 reseñas se indexa sola aunque su ciudad
 * no cumpla `cityMeetsRule` (la página de la ciudad sigue en noindex). Las reseñas son contenido propio de la ficha,
 * como en los referentes. Pura; el país debe ser indexable y el proveedor tener permiso (REQ-830).
 */
export const TOUR_MIN_REVIEWS = 10;

// REQ-11687
export function tourStandsAlone(reviews: number | null | undefined): boolean {
  return (reviews ?? 0) >= TOUR_MIN_REVIEWS;
}

/**
 * REQ-11753 (PO, 22-12-2026: «revisa que esto ya esté de todo el catálogo de todos los proveedores»): toda ficha con
 * costo se indexa sola, sea del proveedor que sea y aunque su ciudad o su país sean chicos. El free tour con menos de
 * 10 reseñas en una ciudad chica sigue la decisión del PO de REQ-11687.
 */
// REQ-11753 REQ-11687
export function fichaIndexable(
  tour: { kind: "free" | "paid" | "own"; reviews: number },
  city: { indexed: boolean },
  country: { indexable: boolean },
): boolean {
  if (tour.kind !== "free") return true;
  return country.indexable && (city.indexed || tourStandsAlone(tour.reviews));
}

/** Estado guardado por ciudad: si está indexada y desde cuándo (ISO, UTC) deja de cumplir la regla. */
export interface CityIndexState { indexed: boolean; failingSince: string | null }

// REQ-090: pasa a noindex solo tras 14 días seguidos sin cumplir; vuelve en cuanto cumple.
export function nextCityIndexState(prev: CityIndexState | null, meets: boolean, now: Date): CityIndexState {
  if (meets) return { indexed: true, failingSince: null };
  const failingSince = prev?.failingSince ?? now.toISOString();
  if (!prev?.indexed) return { indexed: false, failingSince };
  const days = Math.floor((now.getTime() - Date.parse(failingSince)) / DAY_MS);
  return { indexed: days < NOINDEX_AFTER_DAYS, failingSince };
}

/** Lo guardado en City (migración 0015): indexableSince ≠ null = indexada; failingSince = primer día sin cumplir. */
export interface CityIndexRow { id: number; activeTours: number; /** REQ-1203 */ indexableTours?: number; guide: string | null; indexableSince: string | null; failingSince: string | null }
export interface CityIndexUpdate { id: number; indexableSince: string | null; failingSince: string | null }

/**
 * REQ-090: lo que el sync escribe al cerrar una corrida exitosa. failingSince se fija el primer día que deja de
 * cumplir y se borra cuando vuelve a cumplir; indexableSince se vacía al día 14 sin cumplir. Solo devuelve cambios.
 */
// REQ-090 REQ-1202 (la transición de 14 días aplica igual a las ciudades que dejan de cumplir por la regla nueva)
export function planCityIndexing(cities: readonly CityIndexRow[], now: Date): CityIndexUpdate[] {
  const out: CityIndexUpdate[] = [];
  for (const c of cities) {
    const meets = cityMeetsRule({ activeTours: c.activeTours, indexableTours: c.indexableTours, guide: c.guide }); // REQ-1202
    const next = nextCityIndexState({ indexed: !!c.indexableSince, failingSince: c.failingSince }, meets, now);
    const indexableSince = next.indexed ? c.indexableSince ?? now.toISOString() : null;
    if (indexableSince !== c.indexableSince || next.failingSince !== c.failingSince) out.push({ id: c.id, indexableSince, failingSince: next.failingSince });
  }
  return out;
}

// REQ-091: una ciudad sin tours activos no genera página (404).
export function cityHasPage(activeTours: number): boolean {
  return activeTours >= 1;
}

// REQ-091: un país se indexa con al menos una ciudad indexada.
export function countryIndexable(cities: { indexed: boolean }[]): boolean {
  return cities.some((c) => c.indexed);
}

/**
 * REQ-1203: consulta del sync (D1) con los tours publicados (slug, activos, no removed) y, aparte, los indexables:
 * los de proveedores fuera de `excluded` (los false de PROVIDER_INDEXABLE). Pura; la ejecuta guarded-repository.
 */
// REQ-1203
// REQ-11437: `visibles` = lista de permitidos del candado de publicación; undefined = sin ese filtro (pruebas viejas).
export function cityIndexInputsSql(excluded: readonly string[], ocultos: readonly string[] = [], visibles?: readonly string[]): { sql: string; params: string[] } {
  // REQ-3311 (gate C): una ciudad cuyos tours son todos de un proveedor tras bandera no cuenta como publicada.
  const limpio = (p: string) => `'${p.replace(/[^a-z0-9_-]/g, "")}'`;
  const oculto = ocultos.length ? ` AND lower(trim(t."providerId")) NOT IN (${ocultos.map(limpio).join(", ")})` : "";
  const permitido = visibles === undefined ? "" : visibles.length ? ` AND lower(trim(t."providerId")) IN (${visibles.map(limpio).join(", ")})` : " AND 1 = 0";
  const listed = `t."cityId" = c."id" AND t."slug" IS NOT NULL AND t."isActive" = 1 AND t."syncStatus" <> 'removed'${oculto}${permitido}`;
  const params = excluded.map((p) => p.trim().toLowerCase()).filter(Boolean);
  const only = params.length ? ` AND lower(trim(t."providerId")) NOT IN (${params.map(() => "?").join(", ")})` : "";
  return {
    // REQ-1355: slug e iso2 para superponer las guías del repo (loadGuides) como hace /destinos.
    sql: `SELECT c."id", c."slug", (SELECT lower(co."iso2") FROM "Country" co WHERE co."id" = c."countryId") AS "iso2", c."guide", c."indexableSince", c."failingSince", (SELECT COUNT(*) FROM "Tour" t WHERE ${listed}) AS "activeTours", (SELECT COUNT(*) FROM "Tour" t WHERE ${listed}${only}) AS "indexableTours" FROM "City" c WHERE c."slug" IS NOT NULL`,
    params,
  };
}

/**
 * REQ-1355: superpone a las filas del sync las guías propias del repo (llave «pais/ciudad», texto plano), igual que
 * overlayGuides en /destinos. Sin guía en el repo, la fila queda como viene de D1.
 */
export function overlayRepoGuides<T extends CityIndexRow & { key: string | null }>(rows: readonly T[], guides: ReadonlyMap<string, string>): T[] {
  if (!guides.size) return [...rows];
  return rows.map((r) => {
    const g = r.key ? guides.get(r.key) : undefined;
    return g ? { ...r, guide: g } : r;
  });
}
