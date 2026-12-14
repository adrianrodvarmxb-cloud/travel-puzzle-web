/**
 * REQ-11396: el «Desde» de las tarjetas de viajes en los 6 idiomas del sitio. Fuente única: `tripCopy` (copy.ts) lo toma
 * de aquí. Módulo aparte para que el carrusel del inicio no baje todos los textos de la ficha de viajes. Puro.
 */
export const DESDE: Readonly<Record<"es" | "en" | "pt" | "de" | "fr" | "it", string>> = { es: "Desde", en: "From", pt: "A partir de", de: "Ab", fr: "À partir de", it: "Da" };

// REQ-11396: mismo criterio de idioma que tripCopy (uno desconocido cae al inglés).
export function tripFromLabel(lang: string): string {
  return (DESDE as Record<string, string>)[lang] ?? DESDE.en;
}
