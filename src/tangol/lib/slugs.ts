/**
 * REQ-10509: slugs de los tours de Tangol que no tienen (misma regla que Freetour, REQ-086: se conserva el guardado,
 * se genera desde el título y se desempata con sufijo; acotado al proveedor, REQ-3461). Puro.
 */
import { assignTourSlugs, type ExistingTour } from "@/destinations/lib/assign-slugs";
import { slugStatements } from "@/catalog/lib/sql";

export const TANGOL_PROVIDER = "tangol";

/** `providerId` viene del export (tangol o tangol-partidos, REQ-11172); sin él, tangol. */
export interface TourSinSlug { id: string; providerId?: string | null; externalId: number; titleEs: string | null; titleEn: string | null }
export interface SlugFaltante { providerId: string; externalId: number; slug: string; sql: string; params: unknown[] }

// REQ-10509, REQ-11172: cada slug se escribe con el proveedor de su tour.
export function slugsFaltantes(existentes: readonly ExistingTour[], sinSlug: readonly TourSinSlug[]): SlugFaltante[] {
  const prov = (t: TourSinSlug) => t.providerId?.trim() || TANGOL_PROVIDER;
  const incoming = sinSlug.map((t) => ({ providerId: prov(t), externalId: t.externalId, id: t.id, title: (t.titleEs?.trim() || t.titleEn?.trim() || "") }));
  const porClave = new Map(sinSlug.map((t) => [`${prov(t)}:${t.externalId}`, { providerId: prov(t), externalId: t.externalId }]));
  const nuevos = assignTourSlugs(existentes, incoming).flatMap((a) => (a.slug && a.source !== "kept" ? [{ ...porClave.get(a.key)!, slug: a.slug }] : []));
  return nuevos.map((n) => ({ ...n, ...slugStatements([{ externalId: n.externalId, slug: n.slug }], n.providerId)[0] }));
}
