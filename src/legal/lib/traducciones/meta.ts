/**
 * REQ-10802 · canonical y hreflang de Términos, Privacidad y Cookies por idioma. Puro.
 * - Español: canonical relativo como siempre; hreflang es/en solo si la versión en inglés está al día.
 * - Idioma con traducción al día: canonical a su URL con prefijo (hreflang e index según la regla del sitio, REQ-662).
 * - Idioma sin traducción al día (se ve el español): canonical al español y noindex.
 */
import type { SupportedLanguage } from "@/types";
import { localeAlternates } from "@/i18n/lib/alternates";

export interface MetaLegal { canonical: string; languages?: Record<string, string>; index: boolean }

// REQ-10802
export function metaLegal(o: { siteUrl: string; path: string; lang: SupportedLanguage; traducida: boolean; enAlDia: boolean }): MetaLegal {
  const langs: SupportedLanguage[] = o.enAlDia ? ["es", "en"] : ["es"];
  if (o.lang === "es") {
    const a = localeAlternates({ siteUrl: o.siteUrl, path: o.path, lang: "es", langs });
    return { canonical: o.path, index: true, ...(o.enAlDia && a.languages ? { languages: a.languages } : {}) };
  }
  if (!o.traducida) return { canonical: o.path, index: false };
  const a = localeAlternates({ siteUrl: o.siteUrl, path: o.path, lang: o.lang, langs: [...langs, o.lang] });
  return { canonical: a.canonical, index: a.index, ...(a.languages ? { languages: a.languages } : {}) };
}
