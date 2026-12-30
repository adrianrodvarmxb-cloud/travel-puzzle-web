/**
 * REQ-10669 / REQ-10676 (plan de actualización diaria, olas D4 y D5; gate G-D4 «Recalcular al publicar»): clasificación
 * GUARDADA de cada tour. Puro: la bandera, la versión de las reglas, el dato canónico con que se clasifica un tour, su
 * huella, la fila que se guarda, cuándo una fila guardada sirve y qué hacer en cada minuto del recálculo.
 * El I/O vive en ../store-repository.ts y ../store-pass.ts (migración 0046).
 *
 * Decisión de diseño (tarjeta al PO del 13-12-2026, opción recomendada): UNA clasificación por tour, igual en todo el
 * sitio y en todos los idiomas, con el título en español y en inglés (como el recálculo T2b de la 0017).
 */
import type { Dictionary, Mapping } from "../schemas/dictionary";
import type { Gates } from "./gates";
import { mappingVersion } from "./run-plan";
import type { CatalogClass, CatalogTour } from "./publish";
import { cityNamesOf } from "./text";
import type { FormatoOEstado, Seccion } from "./types";

/**
 * Sin variable nueva (el Worker está en el tope de 128): valores de TAXONOMY_SYNC_ENABLED separados por coma.
 * "false" = todo apagado · "true" = recálculo viejo de la 0017 (detenido por INC-015, sin cambio) ·
 * "guardar" = el cron guarda la clasificación (0046) · "guardar,leer" = además las páginas la leen (ola D5).
 */
// REQ-10669 / REQ-11444
export function taxonomyStoreMode(env: { TAXONOMY_SYNC_ENABLED?: string }): { guardar: boolean; leer: boolean } {
  const v = new Set((env.TAXONOMY_SYNC_ENABLED ?? "").split(",").map((x) => x.trim()));
  const guardar = v.has("guardar");
  return { guardar, leer: guardar && v.has("leer") };
}

/** Huella FNV-1a de 32 bits en hex (rápida y estable; no es seguridad, solo detectar cambios). */
export function fnv1a(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/**
 * REQ-10676: versión de las reglas. Cambia con el diccionario, cualquier mapeo, los gates firmados o el código del
 * clasificador (`firma`, ver reglas-firma.ts): publicar reglas nuevas cambia la versión y eso dispara el recálculo.
 */
// REQ-10676 / REQ-11444
export function storedVersion(dict: Dictionary, mappings: Record<string, Mapping>, gates: Gates, firma: string): string {
  return `${mappingVersion(dict, mappings)}|gates:${fnv1a(JSON.stringify(gates))}|reglas:${firma}`;
}

/** Fila de Tour que lee el recálculo guardado. */
export interface StoreTourRow {
  id: string; providerId?: string | null; categoryId: number | string | null; priceValue: number | string | null; durationMinutes: number | null;
  titleEs: string | null; titleEn: string | null; cityTr?: unknown; guideLanguages?: unknown; updatedAt?: string | null;
}

const ISO_LANG: Record<string, string> = { spanish: "es", espanol: "es", "español": "es", english: "en" };
const jsonList = (raw: unknown): string[] => {
  try { const v = typeof raw === "string" ? JSON.parse(raw) : raw; return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []; } catch { return []; }
};
const num = (v: unknown): number | null => { if (v === null || v === undefined || v === "") return null; const n = Number(v); return Number.isFinite(n) ? n : null; };

/** REQ-10669: el dato canónico de un tour (el mismo en todas las páginas e idiomas). */
// REQ-10669 / REQ-11444
export function canonicalTour(r: StoreTourRow): CatalogTour {
  const langs = [...new Set(jsonList(r.guideLanguages).map((l) => ISO_LANG[l.toLowerCase()] ?? l.toLowerCase()))].sort();
  return {
    id: r.id, // REQ-11812
    providerId: r.providerId ?? null,
    categoryId: num(r.categoryId),
    price: num(r.priceValue),
    durationMinutes: num(r.durationMinutes),
    title: [r.titleEs, r.titleEn].filter((x): x is string => !!x && x.trim().length > 0).join(" | "),
    cities: cityNamesOf(r.cityTr),
    languages: langs,
  };
}

export const inputHash = (t: CatalogTour): string =>
  fnv1a(JSON.stringify([t.providerId ?? null, t.categoryId ?? null, t.price, t.durationMinutes ?? null, t.title, t.cities ?? [], t.languages ?? []]));

export interface StoredRow {
  experienceKind: "tour"; experienceId: string; version: string; inputHash: string; sourceUpdatedAt: string | null;
  formato: string; seccion: string; guiaEnPersona: number; temas: string; atributos: string; computedAt: string;
}

export function toStoredRow(id: string, c: CatalogClass, version: string, hash: string, sourceUpdatedAt: string | null, computedAt: string): StoredRow {
  return {
    experienceKind: "tour", experienceId: id, version, inputHash: hash, sourceUpdatedAt,
    formato: c.formato, seccion: c.seccion, guiaEnPersona: c.guiaEnPersona ? 1 : 0,
    temas: JSON.stringify(c.temas ?? []), atributos: JSON.stringify(c.atributos ?? []), computedAt,
  };
}

/**
 * REQ-10676 (ola D5): la fila guardada sirve solo si es de la versión vigente, no está invalidada y (si la página
 * conoce Tour.updatedAt) se clasificó con ese mismo dato. Si no sirve: null y la página clasifica en memoria
 * («mientras termina, solo los tours con etiqueta vieja se calculan al momento»).
 */
// REQ-10676 / REQ-11444
export function fromStored(row: StoredClassLike | null | undefined, version: string, sourceUpdatedAt?: string | null): CatalogClass | null {
  if (!row || row.version !== version || !row.inputHash) return null;
  if (sourceUpdatedAt != null && row.sourceUpdatedAt != null && !sameInstant(row.sourceUpdatedAt, sourceUpdatedAt)) return null;
  return {
    formato: row.formato as FormatoOEstado, seccion: row.seccion as Seccion, guiaEnPersona: Number(row.guiaEnPersona) === 1,
    temas: jsonList(row.temas), atributos: jsonList(row.atributos),
  };
}

/** Mismo instante aunque el formato difiera («…+00:00» de Prisma o «…Z» de toISOString). */
function sameInstant(a: unknown, b: unknown): boolean {
  const x = Date.parse(String(a)), y = Date.parse(String(b));
  return Number.isFinite(x) && Number.isFinite(y) ? x === y : String(a) === String(b);
}

export type StoredClassLike = Pick<StoredRow, "version" | "inputHash" | "sourceUpdatedAt" | "formato" | "seccion" | "guiaEnPersona" | "temas" | "atributos">;

/** REQ-11445: columnas y JOIN de la fila guardada para las consultas de las páginas (solo con «guardar,leer»: la 0046 aplicada). */
export const STORED_SELECT = `ec."version" AS "ecVersion", ec."inputHash" AS "ecHash", ec."sourceUpdatedAt" AS "ecUpdatedAt", ec."formato" AS "ecFormato",
  ec."seccion" AS "ecSeccion", ec."guiaEnPersona" AS "ecGuia", ec."temas" AS "ecTemas", ec."atributos" AS "ecAtributos"`;
export const STORED_JOIN = (tourAlias = "t") => `LEFT JOIN "ExperienceClass" ec ON ec."experienceKind" = 'tour' AND ec."experienceId" = ${tourAlias}."id"`;
// REQ-11445
export function storedFromRow(r: Record<string, unknown>): StoredClassLike | null {
  if (r.ecVersion == null) return null;
  return {
    version: String(r.ecVersion), inputHash: String(r.ecHash ?? ""), sourceUpdatedAt: r.ecUpdatedAt == null ? null : String(r.ecUpdatedAt),
    formato: String(r.ecFormato), seccion: String(r.ecSeccion), guiaEnPersona: Number(r.ecGuia), temas: String(r.ecTemas ?? "[]"), atributos: String(r.ecAtributos ?? "[]"),
  };
}

/** ¿Hay que reescribir la fila? Solo si falta, cambió la versión o cambió el dato. */
export function needsWrite(existing: { version: string | null; inputHash: string | null } | null, version: string, hash: string): boolean {
  return !existing || existing.version !== version || existing.inputHash !== hash;
}

/** G-D4: misma clasificación (sin importar el orden de temas y atributos). */
export function sameClass(a: CatalogClass, b: CatalogClass): boolean {
  const k = (c: CatalogClass) => JSON.stringify([c.formato, c.seccion, c.guiaEnPersona, [...(c.temas ?? [])].sort(), [...(c.atributos ?? [])].sort()]);
  return k(a) === k(b);
}

/** Tours revisados por minuto (una lectura y un lote de UPSERT; 10 mil tours ≈ 5 minutos). */
export const STORE_BATCH = 2000;
/** G-D4: tours que se comparan guardado contra memoria al cerrar cada pasada. */
export const PARITY_SAMPLE = 300;
export const STORE_DONE = "~";

export interface PassInfo { id: string; status: "running" | "done" | "aborted"; startedAt: string; cursor: string; version: string }
export type StoreAction = { action: "idle" } | { action: "start" } | { action: "tours"; pass: PassInfo } | { action: "close"; pass: PassInfo };

/**
 * REQ-10676: qué hacer este minuto. Pasada nueva si no hay ninguna terminada, si cambió la versión de las reglas
 * (publicación con reglas nuevas) o si el último sync exitoso terminó después de la última pasada.
 */
// REQ-10676 / REQ-11444
export function planStorePass(i: { running: PassInfo | null; lastDone: PassInfo | null; lastSyncAt: string | null; version: string }): StoreAction {
  const { running, lastDone, lastSyncAt, version } = i;
  if (running && running.version === version) return running.cursor === STORE_DONE ? { action: "close", pass: running } : { action: "tours", pass: running };
  if (running) return { action: "start" };
  if (!lastDone || lastDone.version !== version) return { action: "start" };
  if (lastSyncAt && lastSyncAt > lastDone.startedAt) return { action: "start" };
  return { action: "idle" };
}
