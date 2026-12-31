/**
 * REQ-12401: corrección al leer de los textos de viajes de agencia (6 idiomas), mientras D1 no se recargue. Puro y
 * reversible: D1 no se toca; quitar la llamada en `loadTripBySlug` regresa el texto guardado.
 * Solo espacios, puntos y las frases fijas que ya se corrigieron en imports/*.json; nada de quitar adjetivos a ciegas.
 */
import type { TargetLang, Translations } from "@/trips/lib/translation";

type Lang = "es" | TargetLang;

const FRASES: Partial<Record<Lang, [string, string][]>> = {
  es: [
    ["Este increíble edificio", "Este edificio"], ["una increíble experiencia", "una experiencia"],
    ["ésta increíble y bella ciudadela", "ésta bella ciudadela"], ["en el mejor broche", "en un buen broche"],
    ["es una serie de increíbles picos menores", "es una serie de picos menores"],
    ["uno de los mejores lugares de interés natural", "uno de los grandes lugares de interés natural"],
    ["con detalles increíbles", "con ricos detalles"], ["unos palacios increíblemente bellos", "unos palacios muy bellos"],
    ["con el mejor sabor", "con buen sabor"], ["asi como", "así como"],
  ],
  en: [
    ["a series of incredible minor peaks", "a series of minor peaks"], ["a series of incredible smaller peaks", "a series of smaller peaks"],
  ],
  pt: [["Desayuno Buffet", "Café da manhã buffet"]], // REQ-12443
  de: [["bei der Veranstalter", "beim Veranstalter"]], // REQ-12362
};

// El punto final en inglés que quedó en el campo en español (campo completo, no fragmentos).
const PUNTO_FINAL: Record<string, string> = {
  "After the Moulin Rouge show the drop off service will serve : Opera area, Arc the Triomph area, Montparnasse area, Eiffel Tower and Bastille areas, where taxis will be available. Return to hotel is not included.":
    "Zonas de la Ópera, Arco del Triunfo, Montparnasse, Torre Eiffel y Bastilla, con taxis, adonde lleva el traslado de salida después del espectáculo del Moulin Rouge. El regreso al hotel no está incluido.",
  "End at the Eiffel Tower": "Torre Eiffel",
  "End on the spot": "El mismo lugar",
  "End of the tour at the Louvre Museum": "Museo del Louvre",
  "End of the tour next to the Louvre museum": "Junto al Museo del Louvre",
  "End of the tour at the Orsay Museum": "Museo de Orsay",
  "End at the Eiffel Tower / Cruise": "Torre Eiffel o el crucero",
  "End to the Eiffel Tower": "Torre Eiffel",
  "End of the tour at the Eiffel Tower": "Torre Eiffel",
  "End of the EIFFEL TOWER tour - 75015 Paris": "Torre Eiffel, 75015 París",
  "End of the tour at the Bateaux Parisiens": "Bateaux Parisiens",
  "End of the cruise - Bateaux Mouches": "Bateaux Mouches, al terminar el crucero",
};

const WEB = /(\S*(?:@|www\.|https?:|\.(?:com|mx|org|net|gob|travel)(?![\p{L}]))\S*)/iu;

export function corregirTexto(texto: string, lang: Lang): string {
  if (lang === "es" && Object.hasOwn(PUNTO_FINAL, texto.trim())) return PUNTO_FINAL[texto.trim()];
  // En francés «;» lleva espacio antes.
  const espacio = lang === "fr" ? /(?<=[\p{L}\p{N})]) +(?=[,.](?:\s|$))/gu : /(?<=[\p{L}\p{N})]) +(?=[,;.](?:\s|$))/gu;
  const limpio = texto.split(WEB).map((parte, i) => (i % 2 ? parte : parte
    .replace(espacio, "")
    .replace(/(?<=\p{Ll}{3})\.(?=\p{Lu}\p{Ll}{2})/gu, ". "))).join("");
  return (FRASES[lang] ?? []).reduce((t, [antes, despues]) => t.replaceAll(antes, despues), limpio);
}

// REQ-12402: tarifario Tour Regular 2027-2028 (USD) de Fantástica China, «Notas» de salidas de cada programa (p. impresa):
// R1 p.6, R2 p.11, R3 p.14, R4 p.16, R5 p.19, R6 p.22, R7 p.25, R7X p.28, R8 p.30, R9 p.33, R10 p.36, R11 p.39, R16 p.54,
// R24 p.67, R25 p.70, R26A/B p.74, R27 p.77, R28 p.80, R29 p.82, R31 p.86, R32 p.89, R33 p.93, R34 p.96, R35 p.99,
// R36 p.102, R38 p.108, R39 p.111, R40 p.116: en algunas temporadas o días la salida se garantiza desde 4 personas.
const DESDE_4 = new Set(("C10-001 C08-002 C10-003 C04-004 C10-005 C13-006 C12-007 C12-008 C06-009 C10-010 C11-011 C13-012 C14-017 C14-025 " +
  "C12-026 C10-027 C13-028 C13-029 C13-030 C04-031 C09-033 C10-034 C16-035 C12-036 C12-037 C12-038 C10-040 C12-041 C22-042").split(" ").map((c) => `FCH-CN-${c}`));

const MINIMO: Record<Lang, [RegExp, string]> = {
  es: [/salidas garantizadas desde 2 personas(?! \()/g, "(desde 4 en algunos días y fechas de salida)"],
  en: [/guaranteed departures from 2 people(?! \()/g, "(from 4 on some departure days and dates)"],
  pt: [/(?:partidas|sa[ií]das) garantidas (?:a partir de|desde) 2 pessoas(?! \()/g, "(a partir de 4 em alguns dias e datas de saída)"],
  de: [/garantierten Abfahrten ab 2 Personen(?! \()/g, "(an manchen Abfahrtstagen und -terminen ab 4)"],
  fr: [/départs garantis à partir de 2 personnes(?! \()/g, "(à partir de 4 certains jours et à certaines dates de départ)"],
  it: [/partenze garantite (?:già )?da 2 persone(?! \()/g, "(da 4 in alcuni giorni e date di partenza)"],
};
const conMinimo = (texto: string, lang: Lang) => texto.replace(MINIMO[lang][0], (m) => `${m} ${MINIMO[lang][1]}`);

// Los textos propios (REQ-11744) dicen «2 viajeros», «2 people», etc. con sus palabras: la nota va tras esa cifra.
const DOS = /(?<![\p{N}.,])2 (?:viajeros|personas|travellers|travelers|people|viajantes|pessoas|voyageurs|personnes|Reisenden|Personen|viaggiatori|persone)(?![\p{L}])/u;

/** REQ-12402: el texto propio de un programa con fechas «desde 4» no puede afirmar «desde 2» a secas. */
export function minimoPropio(html: string | null, code: string, lang: Lang): string | null {
  return html && DESDE_4.has(code) ? html.replace(DOS, (m) => `${m} ${MINIMO[lang][1]}`) : html;
}

const CAMPOS = ["titleEs", "summaryEs", "descriptionEs", "importantInfo", "whatToBring", "accessibility", "visaInfo", "priceNote", "endPoint",
  "highlights", "includes", "excludes", "itinerary", "options", "extras", "meetingPoints"];
const TEXTOS = new Set(["name", "title", "text", "condition", "instructions"]);

/** Copia con cada texto corregido; en objetos solo las llaves que se leen como texto. */
function corregir(v: unknown): unknown {
  if (typeof v === "string") return corregirTexto(v, "es");
  if (Array.isArray(v)) return v.map(corregir);
  if (!v || typeof v !== "object") return v;
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, TEXTOS.has(k) ? corregir(x) : x]));
}

// REQ-12401, REQ-12402
export function corregirViaje<T extends { trip: object; translations: object }>(data: T): T {
  const desde4 = DESDE_4.has((data.trip as { code?: string }).code ?? "");
  const trip = Object.fromEntries(Object.entries(data.trip).map(([k, v]) => [k, !CAMPOS.includes(k) ? v
    : desde4 && k === "descriptionEs" ? conMinimo(corregirTexto(v as string, "es"), "es") : corregir(v)]));
  const translations = Object.fromEntries(Object.entries(data.translations as Translations).map(([lang, entradas]) => [lang,
    Object.fromEntries(Object.entries(entradas ?? {}).map(([k, e]) => {
      const text = corregirTexto(e.text, lang as TargetLang);
      return [k, { ...e, text: desde4 && k === "description" ? conMinimo(text, lang as TargetLang) : text }];
    }))]));
  return { ...data, trip, translations } as T;
}
