/**
 * REQ-11702 (ola 1 de REQ-11688; gate firmado docs/gates-descripciones-resenas-2026-12-20.md): descripción larga propia
 * de cada ficha, en es, en, pt, fr, de e it, escrita con lo que dicen las reseñas de quienes ya fueron. Puro.
 *
 * Decisión 1 del PO (20-12-2026): reemplaza en la ficha la descripción del proveedor, que queda guardada en la base.
 * Solo con permiso escrito del proveedor para usar sus reseñas (`fuentes-resenas.ts`); en la ola 1, FREETOUR.
 *
 * Reglas que revisa `problemasLarga` (si una falla, ese idioma no se guarda y la ficha sigue con la de siempre):
 * - De 2 a 4 párrafos, de MIN_LARGA a MAX_LARGA caracteres, sin viñetas, títulos ni formato, sin emojis ni «!».
 * - Dice de dónde sale: «Según N reseñas» (N = reseñas que se le dieron a la IA), en el idioma de la página.
 * - Texto propio: ninguna secuencia de 8 palabras igual al título, resumen o descripción del proveedor, ni a una reseña.
 * - Sin «gratis», sin precio, sin el operador ni plataformas, sin voseo, sin cifras que no estén en los datos.
 */
import { fingerprint } from "@/trips/lib/translation";
import { listaDeBandera } from "@/traducciones/lib/modo";
import { puedeUsarResenas } from "@/proveedores/lib/fuentes-resenas";
import {
  calificacion1, corto, duracionLegible, GRATIS, IDIOMAS_DESCRIPCION, nGramas, NOMBRE, numeros, PLATAFORMAS, PRECIO, texto, VOSEO,
  type FuenteDescripcion, type IdiomaDescripcion, type ResenaFuente, CONTACTO } from "./descripcion-propia";

/** REQ-11702: interruptor sin variable nueva: palabra «descripciones-largas» en LOCALE_URLS_ENABLED (entra APAGADO). */
export const TOKEN_LARGAS = "descripciones-largas";
// REQ-11702
export const largasEncendidas = (env: { LOCALE_URLS_ENABLED?: string }) => listaDeBandera(env.LOCALE_URLS_ENABLED).includes(TOKEN_LARGAS);

export const MIN_LARGA = 450;
export const MAX_LARGA = 1200;
/** Sin al menos estas reseñas con texto, no hay de dónde contar lo que dicen los viajeros. */
export const MIN_RESENAS_LARGA = 3;
export const MAX_RESENAS_LARGA = 20;
const MAX_CARACTERES_RESENA = 400;
const MAX_CARACTERES_FUENTE = 2500;

// REQ-11702: reseñas con texto, las mejor calificadas primero, recortadas.
export function resenasParaLarga(rs: readonly ResenaFuente[]): ResenaFuente[] {
  return rs
    .filter((r) => texto(r.content).length >= 20)
    .sort((a, b) => b.rate - a.rate)
    .slice(0, MAX_RESENAS_LARGA)
    .map((r) => ({ rate: r.rate, title: r.title ? corto(texto(r.title), 80) : null, content: corto(texto(r.content), MAX_CARACTERES_RESENA) }));
}

const ATRIBUCION: Record<IdiomaDescripcion, (n: number) => string> = {
  es: (n) => `Según ${n} reseñas`, en: (n) => `Based on ${n} reviews`, pt: (n) => `Segundo ${n} avaliações`,
  fr: (n) => `D'après ${n} avis`, de: (n) => `Laut ${n} Bewertungen`, it: (n) => `Secondo ${n} recensioni`,
};
// REQ-11702: la frase que dice de dónde sale el texto.
export function atribucion(lang: IdiomaDescripcion, n: number): string {
  return ATRIBUCION[lang](n);
}
const sinAcentosNiComillas = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘`]/g, "'");

// REQ-11702: si la ficha puede tener descripción larga (permiso escrito y reseñas suficientes).
export function listaParaLarga(f: FuenteDescripcion): { ok: true; resenas: number } | { ok: false; motivo: string } {
  if (!puedeUsarResenas(f.proveedor)) return { ok: false, motivo: `sin permiso escrito para usar reseñas de ${f.proveedor || "este proveedor"}` };
  const n = resenasParaLarga(f.resenas).length;
  if (n < MIN_RESENAS_LARGA) return { ok: false, motivo: `menos de ${MIN_RESENAS_LARGA} reseñas con texto` };
  return { ok: true, resenas: n };
}

// REQ-11702: huella de lo que se le dio a la IA (datos + reseñas usadas).
export function huellaLarga(f: FuenteDescripcion): string {
  const r = resenasParaLarga(f.resenas).map((x) => `${x.rate}|${x.content}`).join("\u0002");
  return fingerprint(["larga-v1", f.titulo, f.resumen, f.descripcion, f.ciudad, f.pais, f.duracion, f.calificacion, f.numResenas, r].map((x) => String(x ?? "")).join("\u0001"));
}

// REQ-11702: mensajes para la IA (una llamada, los 6 idiomas en JSON).
export function promptLarga(f: FuenteDescripcion): { role: string; content: string }[] {
  const resenas = resenasParaLarga(f.resenas);
  const n = resenas.length;
  const datos = {
    experiencia: f.titulo,
    ciudad: f.ciudad,
    pais: f.pais,
    duracion: duracionLegible(f.duracion),
    calificacion: f.calificacion && f.numResenas > 0 ? `${calificacion1(f.calificacion)} de 5` : null,
    resumen_del_proveedor: corto(texto(f.resumen), 600) || null,
    descripcion_del_proveedor: corto(texto(f.descripcion), MAX_CARACTERES_FUENTE) || null,
    lo_que_dicen_las_resenas: resenas.map((r) => `${r.rate}/5: ${r.title ? `${r.title}. ` : ""}${r.content}`),
  };
  const sistema = [
    "Eres el redactor de Travel Puzzle, una agencia de viajes mexicana. Escribes la descripción de una experiencia para su página: qué se hace y qué cuentan los viajeros que ya fueron.",
    "Usa SOLO los datos que te dan: no inventes horarios, lugares, cifras, servicios ni opiniones.",
    "Escribe con tus palabras: no copies frases de la descripción del proveedor ni de las reseñas; resume lo que tienen en común.",
    "Nunca pongas nombres de quienes escribieron las reseñas, ni nombres de guías u operadores.",
    `Estructura: un párrafo con lo que se hace y se ve; un párrafo que empiece exactamente con «${atribucion("es", n)}» y diga en concreto qué destacan los viajeros y qué recomiendan; y, si aporta, un párrafo corto para quién es buena idea. En los otros idiomas, el segundo párrafo empieza con ${IDIOMAS_DESCRIPCION.filter((l) => l !== "es").map((l) => `«${atribucion(l, n)}»`).join(", ")}.`,
    `Cada texto: de 2 a 4 párrafos separados por una línea en blanco, entre ${MIN_LARGA + 50} y ${MAX_LARGA - 100} caracteres, sin títulos, viñetas, negritas, comillas alrededor, emojis ni signos de exclamación.`,
    "Nunca digas «gratis», «gratuito», «free», «kostenlos» ni «gratuit»; no pongas precios; no nombres ninguna plataforma o agencia.",
    "En español escribe en español neutro con tuteo («recorre», «visita», «reserva»), nunca voseo («recorré», «visitá», «reservá»).",
    `Responde SOLO con un objeto JSON con las llaves ${IDIOMAS_DESCRIPCION.map((l) => `"${l}"`).join(", ")}: ${IDIOMAS_DESCRIPCION.map((l) => `${l} = ${NOMBRE[l]}`).join("; ")}. Los otros idiomas dicen lo mismo que el español, escritos con naturalidad en su idioma.`,
  ].join("\n");
  return [
    { role: "system", content: sistema },
    { role: "user", content: JSON.stringify(datos) },
  ];
}

/** Números que el texto puede decir: los de los datos y las reseñas usadas, la duración en horas y N. */
function numerosPermitidos(f: FuenteDescripcion, n: number): Set<string> {
  const m = /^(\d{1,2}):(\d{2})$/.exec((f.duracion ?? "").trim());
  const horas = m ? [String(Number(m[1]) + Number(m[2]) / 60)] : [];
  const fuentes = [f.titulo, texto(f.resumen), texto(f.descripcion), duracionLegible(f.duracion), f.duracion, calificacion1(f.calificacion), f.numResenas, n, ...resenasParaLarga(f.resenas).map((r) => `${r.title ?? ""} ${r.content ?? ""}`)];
  return new Set([...horas, ...numeros(fuentes.map((x) => String(x ?? "")).join(" "))]);
}

const copiaDe = (t: string, fuentes: (string | null | undefined)[]) => {
  const mios = [...nGramas(t, 8)];
  return fuentes.some((src) => {
    const g = nGramas(texto(src), 8);
    return mios.some((x) => g.has(x));
  });
};

// REQ-11702: por qué un texto no sirve como descripción larga (vacío = sirve).
export function problemasLarga(t: string, lang: IdiomaDescripcion, f: FuenteDescripcion): string[] {
  const out: string[] = [];
  const resenas = resenasParaLarga(f.resenas);
  const parrafos = t.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  if (t.length < MIN_LARGA || t.length > MAX_LARGA) out.push(`largo ${t.length} (de ${MIN_LARGA} a ${MAX_LARGA})`);
  if (parrafos.length < 2 || parrafos.length > 4) out.push(`${parrafos.length} párrafos (de 2 a 4)`);
  if (/^\s*([-*•#>]|\d+[.)])\s/m.test(t) || /\*\*|__|<\/?[a-z]/i.test(t) || parrafos.some((p) => p.includes("\n"))) out.push("viñetas, títulos o formato");
  if (/!|\p{Extended_Pictographic}/u.test(t)) out.push("exclamación o emoji");
  if (CONTACTO.test(t)) out.push("trae enlace, correo o teléfono"); // REQ-12267
  if (!sinAcentosNiComillas(t).includes(sinAcentosNiComillas(atribucion(lang, resenas.length)))) out.push(`falta «${atribucion(lang, resenas.length)}»`);
  if (GRATIS[lang].test(t)) out.push("dice gratis");
  if (PRECIO.test(t)) out.push("menciona precio o moneda");
  if (PLATAFORMAS.test(t)) out.push("nombra una plataforma o agencia");
  if (f.operador && f.operador.trim().length >= 4 && t.toLowerCase().includes(f.operador.trim().toLowerCase())) out.push("nombra al operador");
  if (lang === "es" && VOSEO.test(t)) out.push("voseo");
  if (copiaDe(t, [f.titulo, f.resumen, f.descripcion])) out.push("copia 8 palabras seguidas del proveedor");
  if (copiaDe(t, resenas.map((r) => `${r.title ?? ""}. ${r.content ?? ""}`))) out.push("copia 8 palabras seguidas de una reseña");
  const enDatos = numerosPermitidos(f, resenas.length);
  const inventados = numeros(t).filter((x) => !enDatos.has(x));
  if (inventados.length) out.push(`cifras que no están en los datos: ${inventados.join(", ")}`);
  return out;
}

const limpiar = (s: string) => s.replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().replace(/^["'«“„]+|["'»”“]+$/g, "").trim();

// REQ-11702: de la respuesta de la IA, los idiomas que pasan las reglas. Sin español válido, ninguno.
export function largasValidas(raw: string, f: FuenteDescripcion): { validas: Partial<Record<IdiomaDescripcion, string>>; rechazos: string[] } {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  let obj: Record<string, unknown> = {};
  try { if (start >= 0 && end > start) obj = JSON.parse(raw.slice(start, end + 1)); } catch { obj = {}; }
  const validas: Partial<Record<IdiomaDescripcion, string>> = {};
  const rechazos: string[] = [];
  for (const l of IDIOMAS_DESCRIPCION) {
    const v = typeof obj[l] === "string" ? limpiar(obj[l] as string) : "";
    if (!v) { rechazos.push(`${l}: vacío`); continue; }
    const p = problemasLarga(v, l, f);
    if (p.length) rechazos.push(`${l}: ${p.join("; ")}`);
    else validas[l] = v;
  }
  if (!validas.es) return { validas: {}, rechazos };
  return { validas, rechazos };
}

const escapar = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// REQ-11702: el texto guardado, como HTML de párrafos (escapado: es salida de la IA).
export function htmlLarga(t: string): string {
  return t.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${escapar(p)}</p>`).join("");
}

// REQ-11702: lo que pinta la sección «Descripción»: la propia si existe; si no, la del proveedor (decisión 1 del PO).
export function descripcionParaFicha(larga: string | null, delProveedor: string | null): string | null {
  return larga && larga.trim() ? htmlLarga(larga) : delProveedor;
}

/** REQ-11702: SQL (tabla "TourDescripcionLarga", migración propia en otro PR). */
export const SQL_TABLA_LARGA_EXISTE = `SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name = 'TourDescripcionLarga'`;
/** Tours activos de FREETOUR con reseñas y sin descripción larga en español, primero los más reseñados. */
export const SQL_PENDIENTES_LARGA = `SELECT t."id" AS id FROM "Tour" t
  WHERE t."isActive" = 1 AND t."providerId" = 'freetour' AND t."reviewsNumber" > 0
  AND NOT EXISTS (SELECT 1 FROM "TourDescripcionLarga" d WHERE d."tourId" = t."id" AND d."language" = 'es')
  ORDER BY t."reviewsNumber" DESC, t."id" LIMIT ?`;
/** Lote por hora (mismo patrón que REQ-11454): cada corrida descarta por llave los ya hechos. */
export const LOTE_PENDIENTES_LARGA = 60;
export const SQL_HECHAS_LARGA = (n: number) =>
  `SELECT "tourId" AS id FROM "TourDescripcionLarga" WHERE "language" = 'es' AND "tourId" IN (${Array(n).fill("?").join(", ")})`;
/** Reseñas guardadas de FREETOUR con texto (de ellas salen las MAX_RESENAS_LARGA mejor calificadas). */
export const SQL_RESENAS_LARGA = `SELECT "rate" AS rate, "title" AS title, "content" AS content FROM "Review"
  WHERE "tourExternalId" = ? AND "content" IS NOT NULL ORDER BY "addedAt" DESC LIMIT 60`;
export const SQL_GUARDAR_LARGA = `INSERT INTO "TourDescripcionLarga" ("tourId", "language", "text", "srcHash", "updatedAt")
  VALUES (?, ?, ?, ?, ?) ON CONFLICT ("tourId", "language") DO UPDATE SET "text" = excluded."text", "srcHash" = excluded."srcHash", "updatedAt" = excluded."updatedAt"`;
export const SQL_LEER_LARGA = `SELECT "text" AS text FROM "TourDescripcionLarga" WHERE "tourId" = ? AND "language" = ?`;
/** Marca de «se intentó y no pasó» (texto vacío = la ficha sigue con la del proveedor). */
export const MARCA_SIN_LARGA = "";

/**
 * REQ-11702: minutos 3, 6, 9… (fuera de los de traducciones, 1, 4, 7…, y de las descriptions cortas, 2, 5, 8…), sin el
 * minuto 0 (revisión de proveedores) ni el 30 (retenciones).
 */
export function tocaCorrerLargas(now: Date): boolean {
  const m = now.getUTCMinutes();
  return m % 3 === 0 && m !== 0 && m !== 30;
}
