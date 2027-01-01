/** REQ-12341: zona horaria del destino de cada viaje (Trip: primer país y ciudad del recorrido) o tour (Tour), para contar el plazo de cancelación. */
import { zonaDeDestino } from "@/acompanamiento/lib/zona";

export interface D1Zonas { prepare(sql: string): { bind(...v: unknown[]): { all<T>(): Promise<{ results?: T[] }> } } }

const LOTE = 45; // cada id va dos veces en la consulta y D1 admite 100 parámetros

// REQ-12341
export async function zonasDeViajes(db: D1Zonas, tripIds: string[]): Promise<Map<string, string | null>> {
  const ids = [...new Set(tripIds.filter(Boolean))];
  const out = new Map<string, string | null>();
  for (let i = 0; i < ids.length; i += LOTE) {
    const lote = ids.slice(i, i + LOTE);
    const n = lote.map(() => "?").join(", ");
    const r = await db.prepare(`SELECT "id", json_extract("countries", '$[0]') AS "pais", json_extract("cities", '$[0]') AS "ciudad" FROM "Trip" WHERE "id" IN (${n})
      UNION ALL SELECT t."id", k."iso2", REPLACE(c."slug", '-', ' ') FROM "Tour" t LEFT JOIN "Country" k ON k."id" = t."countryId" LEFT JOIN "City" c ON c."id" = t."cityId" WHERE t."id" IN (${n})`)
      .bind(...lote, ...lote).all<{ id: string; pais: string | null; ciudad: string | null }>();
    for (const f of r.results ?? []) out.set(f.id, zonaDeDestino(f.pais, f.ciudad));
  }
  return out;
}
