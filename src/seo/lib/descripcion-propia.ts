/**
 * REQ-11519: description propia de cada ficha (la que lee Google), en es, en, pt, fr, de e it. Puro.
 *
 * Como los referentes (Civitatis, GetYourGuide): texto de Travel Puzzle, no el del proveedor. Se arma con la IA a
 * partir de los datos de la experiencia (título, resumen y descripción del proveedor como hechos, ciudad, duración,
 * calificación) y de lo que dicen sus reseñas, cuando las hay. Una sola llamada devuelve los 6 idiomas.
 *
 * Reglas que revisa `problemasDescripcion` (si una falla, ese idioma no se guarda y la ficha sigue con la de siempre):
 * - De 70 a 155 caracteres, una sola línea, sin comillas alrededor, sin emojis ni «!».
 * - Sin «gratis» (ni su equivalente en el idioma), sin precio, sin el nombre del operador ni de la plataforma.
 * - Español neutro: sin voseo («viví», «descubrí», «reservá»…).
 * - No copia al proveedor: ninguna secuencia de 8 palabras igual a su título, resumen o descripción.
 * - No inventa cifras: todo número que diga tiene que estar en los datos.
 * Huella: si cambian los datos o las reseñas que se usaron, la huella cambia y el cron la vuelve a escribir.
 */
import { revisarTexto } from "./guia-redaccion";
import { fingerprint } from "@/trips/lib/translation";
import { listaDeBandera } from "@/traducciones/lib/modo";

/** REQ-11519: interruptor sin variable nueva (tope de 128): palabra «descripciones-propias» en LOCALE_URLS_ENABLED. */
export const TOKEN_DESCRIPCIONES = "descripciones-propias";
// REQ-11519
export const descripcionesEncendidas = (env: { LOCALE_URLS_ENABLED?: string }) => listaDeBandera(env.LOCALE_URLS_ENABLED).includes(TOKEN_DESCRIPCIONES);

export const IDIOMAS_DESCRIPCION = ["es", "en", "pt", "fr", "de", "it"] as const;
export type IdiomaDescripcion = (typeof IDIOMAS_DESCRIPCION)[number];
export const MIN_CARACTERES = 70;
export const MAX_CARACTERES = 155;
/** Reseñas que se le pasan a la IA y largo máximo de cada una. */
export const MAX_RESENAS = 8;
export const MAX_CARACTERES_RESENA = 400;
const MAX_CARACTERES_FUENTE = 2500;

export interface ResenaFuente { rate: number; title: string | null; content: string | null }
export interface FuenteDescripcion {
  tourId: string;
  proveedor: string;
  operador: string | null;
  titulo: string;
  resumen: string | null;
  descripcion: string | null;
  ciudad: string;
  pais: string;
  duracion: string | null;
  calificacion: number | null;
  numResenas: number;
  resenas: ResenaFuente[];
}

/** «2:30» → «2 h 30 min»; otra forma, tal cual. */
export function duracionLegible(d: string | null): string | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec((d ?? "").trim());
  if (!m) return d?.trim() || null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return [h ? `${h} h` : "", min ? `${min} min` : ""].filter(Boolean).join(" ") || null;
}
export const calificacion1 = (c: number | null) => (c === null || !Number.isFinite(c) ? null : Math.round(c * 10) / 10);
/** Números que la IA puede decir: los de los datos, más la duración en horas con decimal (2:30 → 2.5). */
function numerosPermitidos(f: FuenteDescripcion): Set<string> {
  const m = /^(\d{1,2}):(\d{2})$/.exec((f.duracion ?? "").trim());
  const horas = m ? [String(Number(m[1]) + Number(m[2]) / 60)] : [];
  // REQ-11590: el número de reseñas con separador de miles (1,250 o 1.250) es el mismo dato.
  const miles = String(f.numResenas).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return new Set([...horas, miles, ...numeros([f.titulo, texto(f.resumen), texto(f.descripcion), duracionLegible(f.duracion), f.duracion, calificacion1(f.calificacion), f.numResenas, ...resenasUtiles(f.resenas).map((r) => r.content)].map((x) => String(x ?? "")).join(" "))]);
}

export const texto = (html: string | null | undefined) => (html ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
export const corto = (s: string, max: number) => (s.length > max ? `${s.slice(0, max).replace(/\s+\S*$/, "")}…` : s);

// REQ-11519: las reseñas útiles (con texto), primero las mejor calificadas, recortadas.
export function resenasUtiles(rs: readonly ResenaFuente[]): ResenaFuente[] {
  return rs
    .filter((r) => texto(r.content).length >= 20)
    .sort((a, b) => b.rate - a.rate)
    .slice(0, MAX_RESENAS)
    .map((r) => ({ rate: r.rate, title: r.title ? corto(texto(r.title), 80) : null, content: corto(texto(r.content), MAX_CARACTERES_RESENA) }));
}

// REQ-11519: huella de lo que se le dio a la IA (datos + reseñas usadas).
export function huellaDescripcion(f: FuenteDescripcion): string {
  const r = resenasUtiles(f.resenas).map((x) => `${x.rate}|${x.content}`).join("\u0002");
  return fingerprint([f.titulo, f.resumen, f.descripcion, f.ciudad, f.pais, f.duracion, f.calificacion, f.numResenas, r].map((x) => String(x ?? "")).join("\u0001"));
}

export const NOMBRE: Record<IdiomaDescripcion, string> = { es: "español neutro de México (tuteo, nunca voseo)", en: "English", pt: "português do Brasil", fr: "français", de: "Deutsch (Sie)", it: "italiano" };

// REQ-11519: mensajes para la IA (una llamada, los 6 idiomas en JSON).
export function promptDescripcion(f: FuenteDescripcion): { role: string; content: string }[] {
  const resenas = resenasUtiles(f.resenas);
  const datos = {
    experiencia: f.titulo,
    ciudad: f.ciudad,
    pais: f.pais,
    duracion: duracionLegible(f.duracion),
    calificacion: f.calificacion && f.numResenas > 0 ? `${calificacion1(f.calificacion)} de 5 (${f.numResenas} reseñas)` : null,
    resumen_del_proveedor: corto(texto(f.resumen), 600) || null,
    descripcion_del_proveedor: corto(texto(f.descripcion), MAX_CARACTERES_FUENTE) || null,
    lo_que_dicen_las_resenas: resenas.map((r) => `${r.rate}/5: ${r.title ? `${r.title}. ` : ""}${r.content}`),
  };
  const sistema = [
    "Eres el redactor SEO de Travel Puzzle, una agencia de viajes mexicana. Escribes la meta description (el texto que Google muestra bajo el título) de una experiencia.",
    "Usa SOLO los datos que te dan: no inventes horarios, lugares, cifras, servicios ni opiniones.",
    "Investiga en las reseñas qué destacan los viajeros (el guía, lo que se ve, el ritmo, la comida…) y úsalo si hay reseñas; si no hay, apóyate en lo que se hace y se ve.",
    "Escribe con tus palabras: no copies frases del resumen ni de la descripción del proveedor.",
    "No empieces con «Descubre», «Explora» ni «Conoce» (ni sus equivalentes en otros idiomas): abre con lo más distintivo de esta experiencia y, si hay reseñas, di en concreto qué destacan los viajeros.",
    "El viajero es el protagonista: háblale de tú sobre lo que vivirá, con lo que obtiene en la primera frase. Sin urgencia ni escasez, sin descuentos y sin adjetivos inflados («increíble», «el mejor», «garantizado»).", // REQ-11757
    `Cada texto: una o dos frases, entre ${MIN_CARACTERES + 30} y ${MAX_CARACTERES - 5} caracteres, sin comillas, sin emojis, sin signos de exclamación.`,
    "No repitas el nombre de la experiencia palabra por palabra: di con otras palabras qué se hace.",
    "Si das una cifra (duración, calificación, número de reseñas), cópiala exacta de los datos: sin redondear ni cambiarla.",
    "Nunca digas «gratis», «gratuito», «free», «kostenlos» ni «gratuit»; no pongas precios; no nombres al operador, al guía ni a ninguna plataforma o agencia.",
    "En español escribe en español neutro con tuteo («recorre», «visita», «reserva»), nunca voseo («recorré», «visitá», «reservá»).",
    `Responde SOLO con un objeto JSON con las llaves ${IDIOMAS_DESCRIPCION.map((l) => `"${l}"`).join(", ")}: ${IDIOMAS_DESCRIPCION.map((l) => `${l} = ${NOMBRE[l]}`).join("; ")}. Los otros idiomas dicen lo mismo que el español, escritos con naturalidad en su idioma.`,
  ].join("\n");
  return [
    { role: "system", content: sistema },
    { role: "user", content: JSON.stringify(datos) },
  ];
}

// REQ-11590: segunda oportunidad: la misma conversación más los motivos por los que no pasó.
export function promptCorreccion(f: FuenteDescripcion, previo: string, rechazos: string[]): { role: string; content: string }[] {
  return [
    ...promptDescripcion(f),
    { role: "assistant", content: previo },
    { role: "user", content: `Estos textos no cumplen las reglas: ${rechazos.join(" | ")}. Corrígelos respetando todas las reglas y responde SOLO con el JSON completo de los 6 idiomas.` },
  ];
}

export const GRATIS: Record<IdiomaDescripcion, RegExp> = {
  es: /gratis|gratuit/i, en: /\bfree\b|\bgratis\b/i, pt: /gr[aá]tis|gratuit/i, fr: /gratuit|\bgratis\b|\bfree\b/i, de: /kostenlos|gratis|umsonst|\bfree\b/i, it: /gratis|gratuit/i,
};
export const VOSEO = /(?<!\p{L})(viví|descubrí|reservá|conocé|disfrutá|recorré|explorá|caminá|visitá|podés|tenés|querés|sabés|vení|mirá|probá|aprendé|elegí|aprovechá|sentí|sumate|animate|dejate)(?!\p{L})/iu;
export const PRECIO = /[$€£]|\b(MXN|USD|EUR|pesos?|d[oó]lares?|euros?)\b/i;
export const PLATAFORMAS = /freetour|tangol|civitatis|getyourguide|viator|tripadvisor|big ?bus|extime|tourcms|travel ?puzzle/i;

const palabras = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[a-z0-9ñ]+/g) ?? [];
export function nGramas(s: string, n: number): Set<string> {
  const w = palabras(s);
  const out = new Set<string>();
  for (let i = 0; i + n <= w.length; i++) out.add(w.slice(i, i + n).join(" "));
  return out;
}
// REQ-11744: tramos de `n` palabras seguidas del texto propio que también están en el del proveedor.
export function frasesCopiadas(propio: string, original: string, n = 6): string[] {
  const g = nGramas(texto(original), n);
  return [...nGramas(texto(propio), n)].filter((x) => g.has(x));
}

export const numeros = (s: string) => (s.match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => n.replace(",", "."));

// REQ-11519: limpia la salida de la IA (comillas, espacios) sin cambiar el texto.
export function limpiarDescripcion(s: string): string {
  return s.replace(/\s+/g, " ").trim().replace(/^["'«“„]+|["'»”“]+$/g, "").trim();
}

/** REQ-12267: una reseña no puede colar a dónde llamar o escribir. */
export const CONTACTO = /https?:|www\.|\b[\w-]+\.(com|mx|net|org|io|me|ly)\b|@|\d[\d\s().-]{7,}\d/i;

// REQ-11519: por qué un texto no sirve como description propia (vacío = sirve).
export function problemasDescripcion(t: string, lang: IdiomaDescripcion, f: FuenteDescripcion): string[] {
  const out: string[] = [];
  if (t.length < MIN_CARACTERES || t.length > MAX_CARACTERES) out.push(`largo ${t.length} (de ${MIN_CARACTERES} a ${MAX_CARACTERES})`);
  if (/[\n\r]/.test(t)) out.push("más de una línea");
  if (CONTACTO.test(t)) out.push("trae enlace, correo o teléfono"); // REQ-12267
  if (/!|\p{Extended_Pictographic}/u.test(t)) out.push("exclamación o emoji");
  if (GRATIS[lang].test(t)) out.push("dice gratis");
  const guia = revisarTexto(t).filter((r) => r !== "gratis"); // REQ-11757
  if (guia.length) out.push(`fuera de la guía: ${guia.join(", ")}`);
  if (PRECIO.test(t)) out.push("menciona precio o moneda");
  if (PLATAFORMAS.test(t)) out.push("nombra una plataforma o agencia");
  if (f.operador && f.operador.trim().length >= 4 && t.toLowerCase().includes(f.operador.trim().toLowerCase())) out.push("nombra al operador");
  if (lang === "es" && VOSEO.test(t)) out.push("voseo");
  const copia = [f.titulo, f.resumen, f.descripcion].some((src) => {
    const g = nGramas(texto(src), 8);
    return [...nGramas(t, 8)].some((x) => g.has(x));
  });
  if (copia) out.push("copia 8 palabras seguidas del proveedor");
  const enDatos = numerosPermitidos(f);
  // REQ-11590: «4.8 de 5» es la calificación del dato con su escala; el 5 suelto sigue sin permitirse.
  const sinEscala = f.calificacion ? t.replace(/(\d[.,]\d)\s*(?:\/|de|out of|em|sur|von|su|di)\s*5(?![\d.,]\d|\d)/gi, "$1") : t;
  const inventados = numeros(sinEscala).filter((n) => !enDatos.has(n));
  if (inventados.length) out.push(`cifras que no están en los datos: ${inventados.join(", ")}`);
  return out;
}

// REQ-11519: de la respuesta de la IA, los idiomas que pasan las reglas. Sin español válido, ninguno.
export function descripcionesValidas(raw: string, f: FuenteDescripcion): { validas: Partial<Record<IdiomaDescripcion, string>>; rechazos: string[] } {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  let obj: Record<string, unknown> = {};
  try { if (start >= 0 && end > start) obj = JSON.parse(raw.slice(start, end + 1)); } catch { obj = {}; }
  const validas: Partial<Record<IdiomaDescripcion, string>> = {};
  const rechazos: string[] = [];
  for (const l of IDIOMAS_DESCRIPCION) {
    const v = typeof obj[l] === "string" ? limpiarDescripcion(obj[l] as string) : "";
    if (!v) { rechazos.push(`${l}: vacío`); continue; }
    const p = problemasDescripcion(v, l, f);
    if (p.length) rechazos.push(`${l}: ${p.join("; ")}`);
    else validas[l] = v;
  }
  if (!validas.es) return { validas: {}, rechazos };
  return { validas, rechazos };
}

/** REQ-11519: SQL (tabla "TourDescripcionPropia", migración 0050). */
export const SQL_TABLA_EXISTE = `SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name = 'TourDescripcionPropia'`;
/** Tours activos sin description propia en español, primero los más reseñados (los que más ve Google). */
/** REQ-11590: las marcas vacías de antes del reintento (sin motivo guardado) vuelven a la cola una vez. */
export const SQL_PENDIENTES = `SELECT t."id" AS id FROM "Tour" t
  WHERE t."isActive" = 1 AND NOT EXISTS (SELECT 1 FROM "TourDescripcionPropia" d WHERE d."tourId" = t."id" AND d."language" = 'es'
    AND (d."text" <> '' OR d."srcHash" = 'sin-datos' OR d."srcHash" LIKE 'rechazo2:%'))
  ORDER BY t."reviewsNumber" DESC, t."id" LIMIT ?`;
/**
 * REQ-11454 (reporte de D1 del 20-12-2026, run 50585884965): SQL_PENDIENTES recorre los tours activos y crece con cada tour
 * hecho (3,864 filas por corrida cada 3 min; ~20 mil al terminar). Se lee un lote cada 3 horas (60 corridas × MAX_TOURS) y
 * cada corrida descarta por llave primaria los que ya tienen fila.
 */
export const LOTE_PENDIENTES = 180;
// REQ-11454
export const SQL_HECHAS = `SELECT "tourId" AS id FROM "TourDescripcionPropia" WHERE "language" = 'es' AND "tourId" IN (SELECT value FROM json_each(?))
  AND ("text" <> '' OR "srcHash" = 'sin-datos' OR "srcHash" LIKE 'rechazo2:%')`;
// REQ-11454
export function siguientesPendientes(lista: string[], hechas: Set<string>, limit: number): string[] {
  return lista.filter((id) => !hechas.has(id)).slice(0, limit);
}
export const SQL_FUENTE = `SELECT t."id" AS id, t."providerId" AS proveedor, t."externalId" AS externalId, t."providerTitle" AS operador,
  t."duration" AS duracion, t."rating" AS calificacion, t."reviewsNumber" AS numResenas,
  json_extract(c."translations", '$.es') AS ciudad, json_extract(p."translations", '$.es') AS pais,
  tr."title" AS titulo, tr."brief" AS resumen, tr."description" AS descripcion
  FROM "Tour" t JOIN "City" c ON c."id" = t."cityId" JOIN "Country" p ON p."id" = t."countryId"
  LEFT JOIN "TourTranslation" tr ON tr."tourId" = t."id" AND tr."language" = 'es'
  WHERE t."id" = ?`;
/** Reseñas reales guardadas (hoy solo FREETOUR, por su API); las más recientes con texto. */
export const SQL_RESENAS = `SELECT "rate" AS rate, "title" AS title, "content" AS content FROM "Review"
  WHERE "tourExternalId" = ? AND "content" IS NOT NULL ORDER BY "addedAt" DESC LIMIT 30`;
export const SQL_GUARDAR = `INSERT INTO "TourDescripcionPropia" ("tourId", "language", "text", "srcHash", "updatedAt")
  VALUES (?, ?, ?, ?, ?) ON CONFLICT ("tourId", "language") DO UPDATE SET "text" = excluded."text", "srcHash" = excluded."srcHash", "updatedAt" = excluded."updatedAt"`;
export const SQL_LEER = `SELECT "text" AS text FROM "TourDescripcionPropia" WHERE "tourId" = ? AND "language" = ?`;
/** Marca de «se intentó y no pasó» para no volver a gastar IA en el mismo tour cada corrida (texto vacío = sin propia). */
export const MARCA_SIN_PROPIA = "";
/** REQ-11590: la marca guarda en "srcHash" el motivo del rechazo (para medirlo), con este prefijo y hasta 500 caracteres. */
/** «rechazo2»: las marcas de antes de aceptar la escala («4.8 de 5») vuelven a la cola una vez. */
export const MARCA_RECHAZO = "rechazo2:";
export const marcaRechazo = (motivo: string) => `${MARCA_RECHAZO}${motivo}`.slice(0, 500);

// REQ-11519
export function fuenteDeFila(row: Record<string, unknown>, resenas: ResenaFuente[]): FuenteDescripcion | null {
  const titulo = texto(String(row.titulo ?? ""));
  if (!titulo) return null;
  const n = (v: unknown) => (v === null || v === undefined || v === "" ? null : Number(v));
  return {
    tourId: String(row.id),
    proveedor: String(row.proveedor ?? ""),
    operador: row.operador ? String(row.operador) : null,
    titulo,
    resumen: row.resumen ? String(row.resumen) : null,
    descripcion: row.descripcion ? String(row.descripcion) : null,
    ciudad: String(row.ciudad ?? ""),
    pais: String(row.pais ?? ""),
    duracion: row.duracion ? String(row.duracion) : null,
    calificacion: n(row.calificacion),
    numResenas: Number(row.numResenas ?? 0),
    resenas,
  };
}

/** REQ-11519: minutos 2, 5, 8… (fuera de los del cron de traducciones, 1, 4, 7…). */
export function tocaCorrerDescripciones(now: Date): boolean {
  return now.getUTCMinutes() % 3 === 2;
}

/** REQ-11519: la description propia guardada, o null si no hay o es la marca vacía. */
// REQ-12245: las guardadas antes de una regla se ignoran al leer (el dato en D1 no se toca).
export function descripcionGuardada(row: { text?: unknown } | null | undefined): string | null {
  const t = typeof row?.text === "string" ? row.text.trim() : "";
  return t && !revisarTexto(t).length ? t : null;
}
