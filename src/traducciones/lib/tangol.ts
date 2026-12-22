/**
 * REQ-11033 REQ-11529 / REQ-11427 REQ-11529: traducción de los tours de Tangol (title, brief, description de `TourTranslation`) a
 * en/pt/de/fr/it con IA. Puro: el texto de origen (lo mismo que pinta la ficha: título y resumen en texto, descripción
 * con HTML ligero), la huella del español, qué idiomas faltan o quedaron viejos, la fila traducida y el SQL que la
 * guarda.
 *
 * Reglas:
 * - La fila en otro idioma guarda en "srcHash" (migración 0049) la huella del español del que salió. Si el español
 *   cambia, la huella ya no coincide y se vuelve a traducir.
 * - Una fila en otro idioma SIN huella no es de este cron (otro origen o corrección a mano): nunca se pisa.
 * - El español no se toca nunca (lo escribe el sync de Tangol, que solo hace UPSERT de la fila 'es').
 * - Nada del nombre del proveedor llega al cliente: la salida de la IA pasa por la misma limpieza que el sync (REQ-3372).
 */
import { buildPrompt, fingerprint, TARGET_LANGS, type TargetLang } from "@/trips/lib/translation";
import { htmlToText, sanitizeHtml } from "@/ficha/lib/text";
import { normalizeProviderTitle } from "@/ficha/lib/title-normalize";
import { mentionsProvider, scrubProviderDescription, scrubProviderName } from "@/tangol/lib/text";
import { practicaDeFila, type PracticaEs } from "./practica"; // REQ-11704

export const TANGOL_PROVIDER = "tangol";
/** Pieza máxima de la descripción por llave (los lotes de la IA van de hasta 5,000 caracteres). */
export const MAX_CARACTERES_PIEZA = 3000;
/** Un tour más largo que esto (ya sin estilos) se salta y se registra: no cabe en la ventana de una corrida. */
export const MAX_CARACTERES_TOUR = 24000;

export interface TourEs { title: string | null; brief: string | null; description: string | null; url?: string | null }
export interface FilaTraducida { title: string; brief: string | null; description: string | null }

const CORTE_BLOQUE = /(?<=<\/p>|<\/li>|<br>|<\/ul>|<\/ol>)/i;
const CORTE_FRASE = /(?<=[.!?…]\s)/;

function partir(texto: string, max: number): string[] {
  if (texto.length <= max) return [texto];
  const frases = texto.split(CORTE_FRASE);
  if (frases.length > 1) return juntar(frases, max);
  const out: string[] = [];
  for (let i = 0; i < texto.length; i += max) out.push(texto.slice(i, i + max));
  return out;
}

function juntar(segmentos: string[], max: number): string[] {
  const out: string[] = [];
  let cur = "";
  for (const s of segmentos.flatMap((x) => partir(x, max))) {
    if (cur && cur.length + s.length > max) { out.push(cur); cur = ""; }
    cur += s;
  }
  if (cur) out.push(cur);
  return out;
}

/** Textos a traducir con llave estable: "title", "brief", "description.0", "description.1"… Solo los no vacíos. */
// REQ-11033 REQ-11529
export function fuenteTour(es: TourEs): Record<string, string> {
  const out: Record<string, string> = {};
  const title = normalizeProviderTitle(htmlToText(es.title));
  if (title) out.title = title;
  const brief = htmlToText(es.brief);
  if (brief) out.brief = brief;
  const desc = sanitizeHtml(es.description);
  if (desc) juntar(desc.split(CORTE_BLOQUE), MAX_CARACTERES_PIEZA).forEach((p, i) => { out[`description.${i}`] = p; });
  return out;
}

/** Huella del español tal como está en la base (cualquier cambio del sync en los tres campos la cambia). */
// REQ-11033 REQ-11529
export function huellaTour(es: TourEs): string {
  return fingerprint(`${es.title ?? ""}\u0001${es.brief ?? ""}\u0001${es.description ?? ""}`);
}

/** Idiomas que faltan o cuya huella ya no es la del español; una fila sin huella (ajena o a mano) no se toca. */
// REQ-11033 REQ-11529
export function idiomasPendientes(huella: string, otras: readonly { language: string; srcHash: string | null }[]): TargetLang[] {
  return TARGET_LANGS.filter((l) => {
    const fila = otras.find((o) => o.language === l);
    if (!fila) return true;
    return fila.srcHash !== null && fila.srcHash !== huella;
  });
}

/** Descripción: solo caen las frases que nombran al proveedor, dentro de cada texto, sin romper las etiquetas. */
function limpiarDescripcion(html: string): string | null {
  const out = html
    .replace(/(^|>)([^<]+)(?=<|$)/g, (_m, a: string, txt: string) => a + (mentionsProvider(txt) ? scrubProviderDescription(txt) ?? "" : txt))
    .replace(/<(p|li)>\s*<\/\1>/gi, "")
    .trim();
  return htmlToText(out) ? out : null;
}

/** Fila lista para guardar, o null si la IA no devolvió todas las piezas o el título quedó vacío. */
// REQ-11033 REQ-11529
export function armarTraduccion(fuente: Record<string, string>, resultados: Record<string, string>): FilaTraducida | null {
  for (const k of Object.keys(fuente)) if (!resultados[k]?.trim()) return null;
  const title = scrubProviderName(resultados.title ?? "").trim();
  if (!title) return null;
  const brief = fuente.brief ? scrubProviderName(resultados.brief).trim() || null : null;
  const piezas = Object.keys(fuente).filter((k) => k.startsWith("description.")).sort((a, b) => Number(a.split(".")[1]) - Number(b.split(".")[1]));
  const description = piezas.length ? limpiarDescripcion(piezas.map((k) => resultados[k].trim()).join("")) : null;
  return { title, brief, description };
}

/** Prompt del viaje (mismo glosario: «Travel Puzzle», «Free tour», marcas y lugares sin traducción común) + HTML. */
// REQ-11427 REQ-11529
export function promptTour(lang: TargetLang, items: Record<string, string>) {
  const [system, user] = buildPrompt(lang, items);
  return [
    {
      ...system,
      content: [
        system.content,
        "Some values contain simple HTML tags (<p>, <br>, <strong>, <em>, <b>, <i>, <ul>, <ol>, <li>): keep every tag exactly where it is and translate only the text.",
        "Never mention any tour operator or supplier name.",
      ].join("\n"),
    },
    user,
  ];
}

/**
 * UPSERT de la fila traducida. ?1 id, ?2 tourId, ?3 language, ?4 title, ?5 brief, ?6 description, ?7 url, ?8 srcHash.
 * Solo actualiza filas que ya eran de este cron (con huella) y nunca el español.
 */
// REQ-11033 REQ-11529
export const SQL_GUARDAR =
  'INSERT INTO "TourTranslation" ("id", "tourId", "language", "title", "brief", "description", "url", "srcHash") VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)' +
  ' ON CONFLICT ("tourId", "language") DO UPDATE SET "title" = excluded."title", "brief" = excluded."brief", "description" = excluded."description",' +
  ' "url" = excluded."url", "srcHash" = excluded."srcHash"' +
  ' WHERE "TourTranslation"."srcHash" IS NOT NULL AND excluded."language" <> \'es\'';

// REQ-11704: también las cuatro piezas prácticas en español (columnas de "Tour"), para traducirlas en la misma llamada.
const SELECT_TOUR = `SELECT t."id" AS "tourId", es."title" AS "title", es."brief" AS "brief", es."description" AS "description", es."url" AS "url",
  t."includes" AS "includes", t."excludes" AS "excludes", json_extract(t."meetingPoint", '$.title') AS "meetingPoint", t."providerNotes" AS "providerNotes",
  (SELECT json_group_array(json_object('language', x."language", 'srcHash', x."srcHash")) FROM "TourTranslation" x WHERE x."tourId" = t."id" AND x."language" <> 'es') AS "otras"
FROM "Tour" t JOIN "TourTranslation" es ON es."tourId" = t."id" AND es."language" = 'es'`;
// REQ-11454: «+» en isActive para que D1 (sin estadísticas) busque por el índice de proveedor y no recorra todos los activos.
const VISIBLES = `t."providerId" = '${TANGOL_PROVIDER}' AND +t."isActive" = 1 AND t."slug" IS NOT NULL`;
const IDIOMAS_SQL = TARGET_LANGS.map((l) => `'${l}'`).join(", ");

/** Tours activos con slug a los que les falta alguna fila de idioma (primero lo que nunca se tradujo). ?1 = límite. */
// REQ-11033 REQ-11529
export const SQL_TOURS_FALTANTES = `${SELECT_TOUR}
WHERE ${VISIBLES} AND (SELECT COUNT(*) FROM "TourTranslation" y WHERE y."tourId" = t."id" AND y."language" IN (${IDIOMAS_SQL})) < ${TARGET_LANGS.length}
ORDER BY t."id" LIMIT ?1`;
/**
 * REQ-11694: tours activos de Tangol sin fila en inglés (el inglés primero: es la única versión que se indexa fuera del español,
 * REQ-662). ?1 = límite.
 */
// REQ-11694
export const SQL_TOURS_SIN_INGLES = `${SELECT_TOUR}
WHERE ${VISIBLES} AND NOT EXISTS (SELECT 1 FROM "TourTranslation" y WHERE y."tourId" = t."id" AND y."language" = 'en')
ORDER BY t."id" LIMIT ?1`;
/**
 * REQ-11454 (reporte de D1 del 21-12-2026, run 50923894141): las dos búsquedas de arriba recorrían todos los tours de Tangol
 * cada 3 min (4,143 a 11,557 filas). Ahora se lee una lista de ids por hora y cada corrida lee por llave solo los de la lista
 * que siguen pendientes. ?1 = límite.
 */
export const SQL_IDS_SIN_INGLES = `SELECT t."id" AS "id" ${SQL_TOURS_SIN_INGLES.slice(SQL_TOURS_SIN_INGLES.indexOf('FROM "Tour" t'))}`;
// REQ-11454
export const SQL_IDS_FALTANTES = `SELECT t."id" AS "id" ${SQL_TOURS_FALTANTES.slice(SQL_TOURS_FALTANTES.indexOf('FROM "Tour" t'))}`;
/** ?1 = ids en JSON; ?2 = 1: solo falta el inglés cuenta; 0: cualquier idioma. */
// REQ-11454
export const SQL_TOURS_DE_LISTA = `${SELECT_TOUR}
WHERE t."id" IN (SELECT value FROM json_each(?1)) AND +t."isActive" = 1 AND t."slug" IS NOT NULL
  AND (SELECT COUNT(*) FROM "TourTranslation" y WHERE y."tourId" = t."id" AND (y."language" = 'en' OR (?2 = 0 AND y."language" IN (${IDIOMAS_SQL})))) < CASE WHEN ?2 = 1 THEN 1 ELSE ${TARGET_LANGS.length} END
ORDER BY t."id"`;
/** Página de revisión (para detectar español cambiado). ?1 = límite, ?2 = desplazamiento. */
// REQ-11033 REQ-11529
export const SQL_PAGINA_TOURS = `${SELECT_TOUR}
WHERE ${VISIBLES} ORDER BY t."id" LIMIT ?1 OFFSET ?2`;
// REQ-11033 REQ-11529
export const SQL_CONTAR_TOURS = `SELECT COUNT(*) AS "n" FROM "Tour" t WHERE ${VISIBLES}`;
/** La columna de la huella existe (migración 0049 aplicada). */
// REQ-11033 REQ-11529
export const SQL_COLUMNA_HUELLA = `SELECT COUNT(*) AS "n" FROM pragma_table_info('TourTranslation') WHERE "name" = 'srcHash'`;

/** Fila leída de D1 → tour con su español y sus otros idiomas (la lista llega como JSON en texto). */
// REQ-11033 REQ-11529
export function tourDeFila(r: Record<string, unknown>): { tourId: string; es: TourEs & { url: string }; otras: { language: string; srcHash: string | null }[]; practica: PracticaEs } {
  let otras: { language: string; srcHash: string | null }[] = [];
  try {
    const v = typeof r.otras === "string" ? JSON.parse(r.otras) : r.otras;
    if (Array.isArray(v)) otras = v.filter((o) => o && typeof o.language === "string").map((o) => ({ language: String(o.language), srcHash: o.srcHash == null ? null : String(o.srcHash) }));
  } catch { otras = []; }
  const s = (x: unknown) => (x == null ? null : String(x));
  const practica = practicaDeFila(r) ?? { includes: [], excludes: [], meetingPoint: null, providerNotes: null }; // REQ-11704
  return { tourId: String(r.tourId), es: { title: s(r.title), brief: s(r.brief), description: s(r.description), url: s(r.url) ?? "" }, otras, practica };
}
