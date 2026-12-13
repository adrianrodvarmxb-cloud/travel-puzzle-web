/** REQ-10802 · Carga perezosa de la traducción de un idioma (cada idioma en su propio chunk del servidor). */
import type { IdiomaTraducido, TraduccionesIdioma } from "./tipos";

const CARGAS: Record<IdiomaTraducido, () => Promise<TraduccionesIdioma>> = {
  en: () => import("./en").then((m) => m.EN),
  pt: () => import("./pt").then((m) => m.PT),
  fr: () => import("./fr").then((m) => m.FR),
  de: () => import("./de").then((m) => m.DE),
  it: () => import("./it").then((m) => m.IT),
};

// REQ-10802
export async function cargarTraducciones(lang: string): Promise<TraduccionesIdioma | null> {
  return lang in CARGAS ? CARGAS[lang as IdiomaTraducido]() : null;
}
