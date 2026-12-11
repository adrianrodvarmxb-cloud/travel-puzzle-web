/** REQ-276: URLs de sitemap-paginas.xml: páginas institucionales encendidas + blog publicado. Puro. */
import type { UrlEntry } from "@/seo/lib/sitemaps";
import { PAGE_PATHS, type SitePages } from "./pages";
import { canonicalUrl } from "@/seo/lib/hub";
import { localeAlternates } from "@/i18n/lib/alternates";
import { LOCALES } from "@/i18n/lib/locales";
import { HELP_PATH } from "@/help/lib/faq";
import { LEGAL_PATHS } from "@/legal/lib/labels";

export function sitePagesUrls(pages: Partial<SitePages>, blogUrls: UrlEntry[], siteUrl: string): UrlEntry[] {
  const site = siteUrl.replace(/\/+$/, "");
  const fixed = (["nosotros", "contacto", "expertos"] as const).filter((k) => pages[k]).map((k) => ({ loc: `${site}${PAGE_PATHS[k]}`, lastmod: null }));
  return [...fixed, ...(pages.blog ? blogUrls : [])];
}

/**
 * REQ-11281: núcleo del sitio en sitemap-paginas.xml (Valor Proyectos REQ-012 y REQ-108: toda página indexable en un
 * sitemap). Inicio, /tours y /traslados existen en todos los idiomas: con URLs por idioma entran es y en con hreflang
 * recíproco (los demás van con noindex, REQ-662). /ayuda y los legales solo en español. Sin fecha real, sin lastmod.
 */
// REQ-11281
export function corePagesUrls({ siteUrl, locales, help, transfers }: { siteUrl: string; locales: boolean; help: boolean; transfers: boolean }): UrlEntry[] {
  const site = siteUrl.replace(/\/+$/, "");
  const one = (path: string): UrlEntry[] => [{ loc: canonicalUrl(site, path), lastmod: null }];
  const hub = (path: string): UrlEntry[] => {
    if (!locales) return one(path);
    const a = localeAlternates({ siteUrl: site, path, lang: "es", langs: LOCALES });
    if (!a.index || !a.languages) return one(path);
    const alternates = a.languages;
    return LOCALES.filter((l) => alternates[l]).map((l) => ({ loc: alternates[l], lastmod: null, alternates }));
  };
  return [
    ...hub("/"),
    ...hub("/tours"),
    ...(transfers ? hub("/traslados") : []),
    ...(help ? one(HELP_PATH) : []),
    ...one(LEGAL_PATHS.terms),
    ...one(LEGAL_PATHS.privacy),
  ];
}
