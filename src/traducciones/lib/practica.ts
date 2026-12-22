/**
 * REQ-11704: «Incluye», «No incluye», punto de encuentro e información importante de los tours de Tangol en en/pt/de/fr/it.
 * Petición del PO (Adri, 20-12-2026 19:22 UTC, opción 2): «se abre un REQ para traducir “Incluye”, punto de encuentro e
 * información importante». Puro: las piezas de origen (columnas de `Tour`, solo en español), su huella, la fila
 * traducida y cómo la ficha la usa. La tabla "TourPracticaTraduccion" va en su propia migración.
 *
 * Reglas (las de REQ-11033): la IA traduce con el mismo glosario y conserva el HTML; si falta una pieza, no se guarda;
 * nada del nombre del proveedor llega al cliente; sin traducción, la ficha sigue con el español de siempre.
 */
import { fingerprint, TARGET_LANGS } from "@/trips/lib/translation";
import { sanitizeHtml } from "@/ficha/lib/text";
import { scrubProviderDescription, scrubProviderName } from "@/tangol/lib/text";
import { TANGOL_PROVIDER } from "./tangol";

export interface PracticaEs { includes: string[]; excludes: string[]; meetingPoint: string | null; providerNotes: string | null }
export type PracticaTraducida = PracticaEs;

const strs = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => String(x ?? "").trim()).filter(Boolean) : []);
const json = (v: unknown): unknown => { if (typeof v !== "string") return v; try { return JSON.parse(v); } catch { return null; } };
const html = (v: unknown): string | null => { const s = typeof v === "string" ? sanitizeHtml(v) : null; return s && s.replace(/<[^>]+>|&nbsp;/g, "").trim() ? s : null; };

/** Piezas a traducir con llave estable: "includes.N", "excludes.N", "meetingPoint", "providerNotes". Solo las no vacías. */
// REQ-11704
export function fuentePractica(es: PracticaEs): Record<string, string> {
  const out: Record<string, string> = {};
  strs(es.includes).forEach((x, i) => { out[`includes.${i}`] = x; });
  strs(es.excludes).forEach((x, i) => { out[`excludes.${i}`] = x; });
  const mp = html(es.meetingPoint);
  if (mp) out.meetingPoint = mp;
  const notes = html(es.providerNotes);
  if (notes) out.providerNotes = notes;
  return out;
}

/** Huella del español de las cuatro piezas (si el sync cambia una, la traducción queda vieja). */
// REQ-11704
export function huellaPractica(es: PracticaEs): string {
  return fingerprint(JSON.stringify([strs(es.includes), strs(es.excludes), es.meetingPoint ?? "", es.providerNotes ?? ""]));
}

const piezas = (o: Record<string, string>, p: string) =>
  Object.keys(o).filter((k) => k.startsWith(`${p}.`)).sort((a, b) => Number(a.split(".")[1]) - Number(b.split(".")[1]));

/** Traducción lista para guardar, o null si la IA no devolvió todas las piezas. */
// REQ-11704
export function armarPractica(fuente: Record<string, string>, r: Record<string, string>): PracticaTraducida | null {
  for (const k of Object.keys(fuente)) if (!r[k]?.trim()) return null;
  const lista = (p: string) => piezas(fuente, p).map((k) => scrubProviderName(r[k].trim())).filter(Boolean);
  return {
    includes: lista("includes"),
    excludes: lista("excludes"),
    meetingPoint: fuente.meetingPoint ? scrubProviderName(r.meetingPoint.trim()) || null : null,
    providerNotes: fuente.providerNotes ? scrubProviderDescription(r.providerNotes.trim()) : null,
  };
}

/** Fila leída de D1 (listas como JSON en texto) → traducción, o null si no hay fila. */
// REQ-11704
export function practicaDeFila(r: Record<string, unknown> | null | undefined): PracticaTraducida | null {
  if (!r) return null;
  const s = (x: unknown) => (typeof x === "string" && x.trim() ? x : null);
  return { includes: strs(json(r.includes)), excludes: strs(json(r.excludes)), meetingPoint: s(r.meetingPoint), providerNotes: s(r.providerNotes) };
}

type FilaPractica = { includes: unknown; excludes: unknown; meetingPoint: { title?: string | null; coordinates?: string | null } | null; providerNotes: string | null };

/** La fila de la ficha con las piezas traducidas; sin traducción, la misma fila (español de siempre). */
// REQ-11704
export function aplicarPractica<T extends FilaPractica>(row: T, p: PracticaTraducida | null): T {
  if (!p) return row;
  return {
    ...row,
    includes: p.includes.length ? p.includes : row.includes,
    excludes: p.excludes.length ? p.excludes : row.excludes,
    meetingPoint: row.meetingPoint && p.meetingPoint ? { ...row.meetingPoint, title: p.meetingPoint } : row.meetingPoint,
    providerNotes: p.providerNotes ?? row.providerNotes,
  };
}

/** REQ-11704: SQL (tabla "TourPracticaTraduccion", migración propia). */
export const SQL_TABLA_PRACTICA = `SELECT COUNT(*) AS "n" FROM sqlite_master WHERE type = 'table' AND name = 'TourPracticaTraduccion'`;
const IDIOMAS_SQL = TARGET_LANGS.map((l) => `'${l}'`).join(", ");
/**
 * Tours de Tangol visibles con el título ya traducido a un idioma y sin sus piezas prácticas en ese idioma; primero el
 * inglés (el que Google ya indexa). ?1 = límite. Devuelve el idioma y las cuatro columnas en español.
 */
export const SQL_PRACTICA_PENDIENTES = `SELECT t."id" AS "tourId", y."language" AS "language", t."includes" AS "includes", t."excludes" AS "excludes",
  json_extract(t."meetingPoint", '$.title') AS "meetingPoint", t."providerNotes" AS "providerNotes"
FROM "Tour" t JOIN "TourTranslation" y ON y."tourId" = t."id" AND y."language" IN (${IDIOMAS_SQL}) AND y."srcHash" IS NOT NULL
WHERE t."providerId" = '${TANGOL_PROVIDER}' AND +t."isActive" = 1 AND t."slug" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "TourPracticaTraduccion" p WHERE p."tourId" = t."id" AND p."language" = y."language")
ORDER BY CASE y."language" WHEN 'en' THEN 0 ELSE 1 END, t."id" LIMIT ?1`;
export const SQL_GUARDAR_PRACTICA = `INSERT INTO "TourPracticaTraduccion" ("tourId", "language", "includes", "excludes", "meetingPoint", "providerNotes", "srcHash", "updatedAt")
  VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) ON CONFLICT ("tourId", "language") DO UPDATE SET "includes" = excluded."includes", "excludes" = excluded."excludes",
  "meetingPoint" = excluded."meetingPoint", "providerNotes" = excluded."providerNotes", "srcHash" = excluded."srcHash", "updatedAt" = excluded."updatedAt"`;
export const SQL_LEER_PRACTICA = `SELECT "includes", "excludes", "meetingPoint", "providerNotes" FROM "TourPracticaTraduccion" WHERE "tourId" = ?1 AND "language" = ?2`;
