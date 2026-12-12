/** I/O de las páginas institucionales para sitemap y llms.txt (lee process.env y el registro del blog). */
import { sitePagesFromEnv, PAGE_PATHS, pageLabel, type SitePageKey } from "./lib/pages";
import { hubPagesUrls, pagesWithLocales, sitePagesUrls } from "./lib/sitemap";
import { blogEnv, loadPosts, loadVisiblePosts } from "@/blog/load";
import { blogLangs } from "@/blog/lib/i18n";
import { englishLlmsEntries } from "@/seo/lib/robots";
import { trasladosView } from "@/transfers/lib/page-mode";
import { blogSitemapUrls, blogLlmsEntries, blogSitemapLangs } from "@/blog/lib/seo";
import { guidesSitemapUrls, guidesLangs, GUIDES_PATH } from "@/destinations/lib/guias-index";
import { LOCALES } from "@/i18n/lib/locales";
import { localeUrlsEnabled } from "@/i18n/lib/flags";
import type { UrlEntry } from "@/seo/lib/sitemaps";
import type { SupportedLanguage } from "@/types";
import { loadGuides } from "@/destinations/guias";
import { isPrimeraPiezaEnabled } from "@/tours/lib/menu";

const env = () => process.env as Record<string, string | undefined>;
const site = () => (env().SITE_URL || "https://travelpuzzle.com.mx").replace(/\/+$/, "");

/** REQ-276: entradas de sitemap-paginas.xml (vacío si no hay páginas encendidas). */
export function sitePagesSitemap() {
  const e = env();
  const blog = blogEnv(e).enabled ? blogSitemapUrls(loadPosts(), site()) : [];
  // REQ-3334: el índice de guías de ciudad, cuando /destinos está encendido.
  const guias = isPrimeraPiezaEnabled(e.PRIMERA_PIEZA_ENABLED) ? guidesSitemapUrls(loadGuides(), site()) : [];
  return [...sitePagesUrls(sitePagesFromEnv(e), blog, site()), ...guias];
}

/**
 * REQ-11272: sitemap-paginas.xml completo: home y /tours (lastmod = último cambio real del catálogo, o sin fecha),
 * institucionales, blog y /guias. Con LOCALE_URLS_ENABLED, lo que existe en inglés sale con hreflang es/en/x-default
 * con los mismos idiomas que su metadata (home y /tours: hubAlternates; blog: blogLangs/postLangs; /guias: guidesLangs).
 */
// REQ-11272
export function sitePagesSitemapEntries(o: { catalogLastmod: string | null }): UrlEntry[] {
  const e = env();
  const posts = blogEnv(e).enabled ? loadPosts() : [];
  const guides = isPrimeraPiezaEnabled(e.PRIMERA_PIEZA_ENABLED) ? loadGuides() : [];
  const base = [...hubPagesUrls(site(), o.catalogLastmod), ...sitePagesUrls(sitePagesFromEnv(e), blogSitemapUrls(posts, site()), site()), ...guidesSitemapUrls(guides, site())];
  if (!localeUrlsEnabled(e)) return base;
  const langs: Record<string, readonly SupportedLanguage[]> = {
    "/": LOCALES,
    "/tours": LOCALES,
    ...(sitePagesFromEnv(e).blog ? blogSitemapLangs(posts) : {}),
    ...(guides.length ? { [GUIDES_PATH]: guidesLangs(guides) } : {}),
  };
  return pagesWithLocales(base, site(), (p) => langs[p]);
}

/** REQ-276: páginas para llms.txt (el blog solo si tiene publicados). */
export function sitePagesForLlms(): { name: string; url: string }[] {
  const urls = new Set(sitePagesSitemap().map((u) => u.loc));
  return (Object.keys(PAGE_PATHS) as SitePageKey[])
    .map((k) => ({ name: pageLabel(k, "es"), url: `${site()}${PAGE_PATHS[k]}` }))
    .filter((p) => urls.has(p.url));
}

/** REQ-973: entradas del blog para llms.txt (vacío si el blog está apagado o sin publicados). */
export function blogForLlms(): { name: string; url: string }[] {
  return blogEnv(env()).enabled ? blogLlmsEntries(loadPosts(), site()) : [];
}

/**
 * REQ-11282: páginas en inglés para llms.txt, solo con LOCALE_URLS_ENABLED (sin ella no existen URLs /en).
 * Traslados si la página existe sin depender de la base; blog y guías si tienen alguna entrada en inglés publicada.
 */
export function englishForLlms(): { name: string; url: string }[] {
  const e = env();
  if (!localeUrlsEnabled(e)) return [];
  const t = trasladosView(e);
  const be = blogEnv(e);
  const posts = be.enabled ? loadVisiblePosts({ ...be, showDrafts: false }) : [];
  const guides = isPrimeraPiezaEnabled(e.PRIMERA_PIEZA_ENABLED) ? guidesLangs(loadGuides()).includes("en") : false;
  return englishLlmsEntries({ siteUrl: site(), transfers: t.found && t.mode !== "hidden", blog: blogLangs(posts).includes("en"), guides });
}
