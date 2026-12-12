/** REQ-276: URLs de sitemap-paginas.xml: páginas institucionales encendidas + blog publicado. Puro. */
import { localeEntries, type UrlEntry } from "@/seo/lib/sitemaps";
import type { SupportedLanguage } from "@/types";
import { PAGE_PATHS, type SitePages } from "./pages";

export function sitePagesUrls(pages: Partial<SitePages>, blogUrls: UrlEntry[], siteUrl: string): UrlEntry[] {
  const site = siteUrl.replace(/\/+$/, "");
  const fixed = (["nosotros", "contacto", "expertos"] as const).filter((k) => pages[k]).map((k) => ({ loc: `${site}${PAGE_PATHS[k]}`, lastmod: null }));
  return [...fixed, ...(pages.blog ? blogUrls : [])];
}

/** REQ-11272: rutas de la home y del hub de experiencias, que siempre existen. */
export const HUB_PAGE_PATHS = ["/", "/tours"] as const;

/**
 * REQ-11272: la home y /tours en sitemap-paginas.xml. `lastmod` = último cambio real del catálogo que muestran
 * (catalogLastmod); sin esa fuente, null: nunca la fecha de hoy.
 */
// REQ-11272
export function hubPagesUrls(siteUrl: string, lastmod: string | null): UrlEntry[] {
  const site = siteUrl.replace(/\/+$/, "");
  return HUB_PAGE_PATHS.map((p) => ({ loc: `${site}${p}`, lastmod }));
}

/**
 * REQ-11272: con LOCALE_URLS_ENABLED, cada URL de sitemap-paginas.xml con versión en otro idioma sale una vez por
 * idioma indexable con xhtml:link es/en/x-default (la misma expansión de destinos y tours). `langsOf(ruta)` = idiomas
 * en que esa página existe (los mismos que usa su metadata); undefined = solo español, sin hreflang.
 */
// REQ-11272
export function pagesWithLocales(entries: UrlEntry[], siteUrl: string, langsOf: (path: string) => readonly SupportedLanguage[] | undefined): UrlEntry[] {
  const site = siteUrl.replace(/\/+$/, "");
  return entries.flatMap((e) => {
    if (!e.loc.startsWith(site)) return [e];
    const path = e.loc.slice(site.length) || "/";
    return localeEntries(site, path, e.lastmod, langsOf(path));
  });
}
