/**
 * REQ-12401: corrección al leer de los textos de viajes de agencia (es y en), mientras D1 no se recargue. Puro y
 * reversible: D1 no se toca; quitar la llamada en `loadTripBySlug` regresa el texto guardado.
 * Solo espacios, puntos y las frases fijas que ya se corrigieron en imports/*.json; nada de quitar adjetivos a ciegas.
 */
const FRASES: Record<"es" | "en", [string, string][]> = {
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

export function corregirTexto(texto: string, lang: "es" | "en"): string {
  if (lang === "es" && Object.hasOwn(PUNTO_FINAL, texto.trim())) return PUNTO_FINAL[texto.trim()];
  const limpio = texto.split(WEB).map((parte, i) => (i % 2 ? parte : parte
    .replace(/(?<=[\p{L}\p{N})]) +(?=[,;.](?:\s|$))/gu, "")
    .replace(/(?<=[a-záéíóúñ]{3})\.(?=[A-ZÁÉÍÓÚ][a-záéíóú]{2})/gu, ". "))).join("");
  return FRASES[lang].reduce((t, [antes, despues]) => t.replaceAll(antes, despues), limpio);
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

// REQ-12401
export function corregirViaje<T extends { trip: object; translations: object }>(data: T): T {
  const trip = Object.fromEntries(Object.entries(data.trip).map(([k, v]) => [k, CAMPOS.includes(k) ? corregir(v) : v]));
  const en = (data.translations as { en?: Record<string, { text: string }> }).en;
  const translations = en
    ? { ...data.translations, en: Object.fromEntries(Object.entries(en).map(([k, e]) => [k, { ...e, text: corregirTexto(e.text, "en") }])) }
    : data.translations;
  return { ...data, trip, translations } as T;
}
