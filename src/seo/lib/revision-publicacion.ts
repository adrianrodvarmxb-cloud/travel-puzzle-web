/**
 * REQ-12399: paso obligatorio antes de publicar una experiencia nueva: la guía de redacción más los errores de escritura
 * que se pueden detectar solos. Puro. Lo ya publicado no pasa por aquí (sigue visible).
 */
import { revisarTexto } from "./guia-redaccion";
import { VOSEO } from "./descripcion-propia";

// Direcciones web y correos no se revisan («Medellín.Travel», «gob.mx»).
const WEB = /\S*(?:@|www\.|https?:|\.(?:com|mx|org|net|gob|travel)(?![\p{L}]))\S*/giu;

// `en`: también vale en inglés; lo demás es solo del español (en francés se deja espacio antes de «;»).
const ERRORES: [string, RegExp, "es" | "en" | "todos"][] = [
  ["espacio antes de un signo", /[\p{L}\p{N})] +[,;.](?=\s|$)/u, "en"],
  ["falta un espacio", /[a-záéíóúñ]{2}[,;](?=[a-záéíóú]{2})|[a-záéíóúñ]{3}\.(?=[A-ZÁÉÍÓÚ][a-záéíóú]{2})/u, "en"],
  ["palabra repetida", /(?<![\p{L}\p{N}.-])(de|la|el|los|las|en|que|y|un|una|con|por|the|of) \1(?![\p{L}\p{N}-])/iu, "en"],
  ["voseo", VOSEO, "es"],
  ["falta un acento", /(?<![\p{L}-])(asi|tambien|ademas|despues|traves|informacion|ubicacion)(?![\p{L}-])/iu, "es"],
  ["texto en inglés", /^(?![\s\S]*(?<!\p{L})(?:el|los|las|del|con|una?|y)(?!\p{L}))(?=(?:[\s\S]*?(?<!\p{L})(?:the|will|and|of|at|with)(?!\p{L})){3})/iu, "es"],
  ["restos de formato", /Ã[©³¡­±º]|â€|\uFFFD|&(?:nbsp|amp|quot);|Parte superior d[oe]/, "todos"],
];

export function erroresDeEscritura(texto: string, lang = "es"): string[] {
  const t = texto.replace(WEB, " ").replace(/\s+/g, " ").trim();
  return [
    ...revisarTexto(t),
    ...ERRORES.filter(([, r, en]) => (en === "todos" || lang === "es" || (en === "en" && lang === "en")) && r.test(t)).map(([n]) => n),
  ];
}

/** Los textos de un viaje (gestor, carga o fila de D1). */
export interface TextosViaje {
  /** Con agencia valen las condiciones del operador (REQ-12399). */
  agencyId?: string | null;
  titleEs?: string; summaryEs?: string; descriptionEs?: string; titleEn?: string; summaryEn?: string; descriptionEn?: string;
  importantInfo?: string; whatToBring?: string; accessibility?: string; visaInfo?: string | null; priceNote?: string; endPoint?: string;
  highlights?: string[]; includes?: string[]; excludes?: string[];
  itinerary?: { title?: string; text?: string }[]; options?: { name?: string }[]; extras?: { name?: string; condition?: string }[];
  meetingPoints?: { instructions?: string }[];
}

/**
 * REQ-12399 (coordinador, 25-12-2026; reversible si el PO no está de acuerdo): condiciones que el operador escribe en su
 * tarifario o contrato. Valen solo en viajes de agencia; los textos propios siguen la guía completa.
 */
const DEL_OPERADOR = [/salidas?(?: regulares)? garantizadas?/giu, /(?<=(?:niñ[oa]s?|menores)(?![\p{L}])[^.\n]{0,120}?)\d+ ?% de descuento/giu];

// REQ-12399
export function revisarViaje(t: TextosViaje): string[] {
  const campos: [string, string | null | undefined, string?][] = [
    ["del título", t.titleEs], ["del resumen", t.summaryEs], ["de la descripción", t.descriptionEs],
    ["del título en inglés", t.titleEn, "en"], ["del resumen en inglés", t.summaryEn, "en"], ["de la descripción en inglés", t.descriptionEn, "en"],
    ["de la información importante", t.importantInfo], ["de qué llevar", t.whatToBring], ["de accesibilidad", t.accessibility],
    ["de la visa", t.visaInfo], ["de la nota de precio", t.priceNote], ["del punto final", t.endPoint],
    ...(["highlights", "includes", "excludes"] as const).flatMap((k) =>
      (t[k] ?? []).map((v): [string, string] => [{ highlights: "de lo destacado", includes: "de qué incluye", excludes: "de qué no incluye" }[k], v])),
    ...(t.itinerary ?? []).flatMap((d, i): [string, string | undefined][] => [[`del itinerario (día ${i + 1})`, d.title], [`del itinerario (día ${i + 1})`, d.text]]),
    ...(t.options ?? []).map((o): [string, string | undefined] => ["de las opciones", o.name]),
    ...(t.extras ?? []).flatMap((x): [string, string | undefined][] => [["de los extras", x.name], ["de los extras", x.condition]]),
    ...(t.meetingPoints ?? []).map((p): [string, string | undefined] => ["del punto de encuentro", p.instructions]),
  ];
  const propio = (v: string) => (t.agencyId ? DEL_OPERADOR.reduce((s, r) => s.replace(r, "condición del operador"), v) : v);
  return [...new Set(campos.flatMap(([campo, v, lang]) => (v ? erroresDeEscritura(propio(v), lang).map((e) => `texto ${campo}: ${e}`) : [])))];
}
