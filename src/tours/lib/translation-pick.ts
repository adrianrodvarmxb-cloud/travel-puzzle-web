/**
 * REQ-11427 REQ-11528: texto del tour del catálogo (TourTranslation) en el idioma de la página, con caída al español y luego
 * al inglés. Antes /pt|fr|de|it/tours pedía solo el idioma de la página y un tour sin esa traducción (Tangol y otros
 * que solo traen es/en) salía con la tarjeta sin título. Puro: recibe las traducciones ya leídas.
 */
export const translationLangs = (lang: string): string[] => [...new Set([lang, "es", "en"])];

// REQ-11427 REQ-11528
export function pickTranslation<T extends { language?: string | null; title?: string | null }>(list: readonly T[] | null | undefined, lang: string): T[] {
  const ok = (list ?? []).filter((t) => (t.title ?? "").trim());
  for (const l of translationLangs(lang)) {
    const hit = ok.find((t) => t.language === l);
    if (hit) return [hit];
  }
  return ok.length ? [ok[0]] : [];
}

/** La fila con una sola traducción (la elegida), como esperan el transformador y el payload de /tours (`translations[0]`). */
export function withPickedTranslation<R extends { translations: readonly { language?: string | null; title?: string | null }[] }>(row: R, lang: string): R {
  return { ...row, translations: pickTranslation(row.translations, lang) };
}
