/** I/O de las páginas institucionales para sitemap y llms.txt (lee process.env y el registro del blog). */
import { sitePagesFromEnv, PAGE_PATHS, pageLabel, type SitePageKey } from "./lib/pages";
import { sitePagesUrls, corePagesUrls } from "./lib/sitemap";
import { localeUrlsEnabled } from "@/i18n/lib/flags";
import { isHelpVisible } from "@/help/lib/faq";
import { trasladosView } from "@/transfers/lib/page-mode";
import { blogEnv, loadPosts } from "@/blog/load";
import { blogSitemapUrls, blogLlmsEntries } from "@/blog/lib/seo";
import { guidesSitemapUrls } from "@/destinations/lib/guias-index";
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
  // REQ-11281: inicio, /tours, /traslados, /ayuda y legales (con /traslados solo si la página existe; en modo oculto
  // depende de la base y se deja fuera para no anunciar un posible 404).
  const t = trasladosView(e);
  const core = isPrimeraPiezaEnabled(e.PRIMERA_PIEZA_ENABLED)
    ? corePagesUrls({ siteUrl: site(), locales: localeUrlsEnabled(e), help: isHelpVisible(e.BOOKINGS_ENABLED), transfers: t.found && t.mode !== "hidden" })
    : [];
  return [...core, ...sitePagesUrls(sitePagesFromEnv(e), blog, site()), ...guias];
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
