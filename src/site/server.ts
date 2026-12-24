/** I/O de las páginas institucionales para sitemap y llms.txt (lee process.env y el registro del blog). */
import { sitePagesFromEnv, PAGE_PATHS, pageLabel, type SitePageKey } from "./lib/pages";
import { corePagesUrls, hubPagesUrls, pagesWithLocales, sitePagesUrls, TRANSFERS_PAGE_PATH } from "./lib/sitemap";
import { isHelpVisible } from "@/help/lib/faq";
import { blogEnv, loadPosts, loadVisiblePosts } from "@/blog/load";
import { blogLangs } from "@/blog/lib/i18n";
import { pillarPath, pillarsWithPosts } from "@/blog/lib/registry";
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
  // REQ-11281: /traslados (solo si la página existe sin depender de la base; en modo oculto depende de la base y se deja
  // fuera para no anunciar un posible 404), /ayuda (solo visible) y los legales, después de la home y /tours.
  const t = trasladosView(e);
  const transfers = t.found && t.mode !== "hidden";
  const core = corePagesUrls({ siteUrl: site(), help: isHelpVisible(e.BOOKINGS_ENABLED), transfers });
  const base = [...hubPagesUrls(site(), o.catalogLastmod), ...core, ...sitePagesUrls(sitePagesFromEnv(e), blogSitemapUrls(posts, site()), site()), ...guidesSitemapUrls(guides, site())];
  if (!localeUrlsEnabled(e)) return base;
  const langs: Record<string, readonly SupportedLanguage[]> = {
    "/": LOCALES,
    "/tours": LOCALES,
    ...(sitePagesFromEnv(e).blog ? blogSitemapLangs(posts) : {}),
    ...(guides.length ? { [GUIDES_PATH]: guidesLangs(guides) } : {}),
  };
  // REQ-11281: /traslados existe en todos los idiomas, como /tours (asignado aparte: la llave calculada dentro del
  // literal desborda la pila de tsc).
  if (transfers) langs[TRANSFERS_PAGE_PATH] = LOCALES;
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

/** REQ-11918: secciones que faltaban en llms.txt (traslados, guías de ciudad y ayuda), solo si su página existe. */
export function seccionesForLlms(): { name: string; url: string }[] {
  const e = env();
  const t = trasladosView(e);
  return [
    ...(t.found && t.mode !== "hidden" ? [{ name: "Traslados", url: `${site()}${TRANSFERS_PAGE_PATH}` }] : []),
    ...(isPrimeraPiezaEnabled(e.PRIMERA_PIEZA_ENABLED) && loadGuides().length ? [{ name: "Guías de ciudad", url: `${site()}${GUIDES_PATH}` }] : []),
    ...(isHelpVisible(e.BOOKINGS_ENABLED) ? [{ name: "Ayuda", url: `${site()}/ayuda` }] : []),
  ];
}

/** REQ-11918: las guías por destino del blog (pilares con entradas) para llms.txt. */
export function pilaresForLlms(): { name: string; url: string }[] {
  const be = blogEnv(env());
  return be.enabled ? pillarsWithPosts(loadVisiblePosts({ ...be, showDrafts: false })).map((p) => ({ name: p.h1, url: `${site()}${pillarPath(p.slug)}` })) : [];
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
