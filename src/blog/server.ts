/** I/O del blog para las páginas: banderas desde process.env y registro validado. */
import { blogEnv, loadPosts, loadVisiblePosts } from "./load";

export function blogState() {
  const env = process.env as Record<string, string | undefined>;
  const flags = blogEnv(env);
  return {
    flags,
    visible: loadVisiblePosts(flags),
    all: flags.enabled ? loadPosts() : [],
    siteUrl: (env.SITE_URL || "https://travelpuzzle.com.mx").replace(/\/+$/, ""),
    whatsapp: /^\d{10,15}$/.test(env.WHATSAPP_NUMBER ?? "") ? (env.WHATSAPP_NUMBER as string) : null,
    nosotros: env.NOSOTROS_ENABLED === "true",
  };
}

import type { BlogLang } from "./lib/i18n";

/** REQ-3450: idioma de la página del blog (es sin prefijo; /en/… con LOCALE_URLS_ENABLED). Otro idioma, null (404). */
// REQ-11520: los 6 idiomas del sitio; un idioma sin versiones da 404 en la página (postsIn vacío).
export async function blogLanguage(): Promise<{ lang: BlogLang; hreflang: boolean } | null> {
  const { destinosLanguage } = await import("@/destinations/server");
  const { lang, hreflang } = await destinosLanguage();
  return (["es", "en", "pt", "fr", "de", "it"] as string[]).includes(lang) ? { lang: lang as BlogLang, hreflang } : null;
}
