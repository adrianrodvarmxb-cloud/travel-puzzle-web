/**
 * Sitemaps por país: sitemap-index.xml → sitemap-destinos.xml y sitemap-tours-{pais}.xml. Puro.
 * Solo URLs canónicas indexables que responden 200. lastmod = último cambio real del contenido
 * (contentHash de la Ola 1 o guía editada), nunca la fecha del sync: la entrada no la recibe.
 */
import { REGIONES, regionPath } from "@/destinations/lib/regiones"; // REQ-11609
import { ROUTES, countryPath, cityPath, tourPath, type TourStatus } from "@/destinations/lib/routes";
import type { SupportedLanguage } from "@/types";
import { localeAlternates } from "@/i18n/lib/alternates";
import { LOCALES } from "@/i18n/lib/locales";

/**
 * REQ-663 (Gate 3): `langs` = idiomas en que la página es indexable (solo con LOCALE_URLS_ENABLED). Sin `langs`,
 * una sola URL en español como antes. Con `langs`, una <url> por idioma indexable, cada una con la misma serie de
 * xhtml:link (recíproca) y x-default = español. Lo que no es indexable no entra en ningún idioma.
 */
type Langs = { langs?: readonly SupportedLanguage[] };
export interface SitemapInput {
  siteUrl: string;
  countries: ({ slug: string; indexable: boolean } & Langs)[];
  cities: ({ countrySlug: string; slug: string; indexable: boolean; guideUpdatedAt: string | null } & Langs)[];
  /** REQ-11687: `standalone` = ficha que se indexa sola aunque su ciudad o su país no sean indexables (REQ-11753: lo decide `fichaIndexable`). */
  tours: ({ countrySlug: string; citySlug: string; slug: string | null; status: TourStatus; contentUpdatedAt: string; standalone?: boolean } & Langs)[];
  /** REQ-11579: páginas de atracción indexables, con el último cambio real de sus tours. */
  atracciones?: ({ path: string; updatedAt: string | null } & Langs)[];
  /** REQ-663: idiomas del hub /destinos (con la bandera). */
  hubLangs?: readonly SupportedLanguage[];
  /** REQ-11112: false = /la-primera-pieza no es indexable (muestra contenido de FREETOUR) y no entra. Sin el campo, entra como antes. */
  primeraPieza?: boolean;
  /** REQ-584: fichas /viajes canónicas (ver sitemaps-viajes.ts), con el updatedAt del viaje. */
  trips?: ({ path: string; updatedAt: string } & Langs)[];
  /** REQ-11198: tope de <url> por archivo de fichas (por omisión SITEMAP_MAX_URLS). */
  maxUrlsPerFile?: number;
  /**
   * REQ-11272: URLs de sitemap-paginas.xml (home, /tours, institucionales, blog, /guias), ya con sus alternates.
   * Con alguna, el archivo se arma aquí con los demás, sin repetir URLs, y entra al índice con su lastmod real.
   */
  pages?: UrlEntry[];
}

/**
 * REQ-11198: tope de <url> por archivo de fichas. Google admite 50 000 URLs o 50 MB; con hreflang cada <url> lleva
 * hasta 7 xhtml:link (≈1 KB), así que 10 000 deja margen en los dos límites. Al pasarlo, el país se divide en
 * sitemap-tours-{pais}.xml (primera parte, mismo nombre que hoy), sitemap-tours-{pais}-2.xml, -3…
 */
export const SITEMAP_MAX_URLS = 10_000;
export interface UrlEntry { loc: string; lastmod: string | null; /** REQ-663: hreflang → URL */ alternates?: Record<string, string> }

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const day = (iso: string | null) => (iso ? new Date(iso).toISOString().slice(0, 10) : null);
const latest = (xs: (string | null)[]) => xs.filter((x): x is string => !!x).sort().at(-1) ?? null;
const HEAD = '<?xml version="1.0" encoding="UTF-8"?>\n';
const NS = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';
const XHTML = 'xmlns:xhtml="http://www.w3.org/1999/xhtml"';
const alt = (a?: Record<string, string>) => (a ? Object.entries(a).map(([l, h]) => `<xhtml:link rel="alternate" hreflang="${esc(l)}" href="${esc(h)}"/>`).join("") : "");
const lm = (d: string | null) => (d ? `<lastmod>${d}</lastmod>` : "");

/**
 * REQ-11272 (antes dentro de buildSitemaps, REQ-663): una entrada por idioma indexable con sus alternates (es/en +
 * x-default, recíprocos). Sin `langs`, la URL en español de siempre. La usan destinos, tours y sitemap-paginas.xml.
 */
// REQ-11272 REQ-663
export function localeEntries(siteUrl: string, path: string, lastmod: string | null, langs?: readonly SupportedLanguage[]): UrlEntry[] {
  const site = siteUrl.replace(/\/+$/, "");
  if (!langs) return [{ loc: `${site}${path}`, lastmod }];
  const es = localeAlternates({ siteUrl: site, path, lang: "es", langs });
  if (!es.index || !es.languages) return [{ loc: `${site}${path}`, lastmod }];
  return LOCALES.filter((l) => es.languages![l]).map((l) => ({ loc: es.languages![l], lastmod, alternates: es.languages! }));
}

type CatalogInput = Pick<SitemapInput, "countries" | "cities" | "tours">;
const cityKey = (pais: string, ciudad: string) => `${pais}/${ciudad}`;

// REQ-102: lo indexable del catálogo y el último cambio real de cada ciudad (su guía o sus tours publicados).
function catalogState({ countries, cities, tours }: CatalogInput) {
  const countryOk = new Set(countries.filter((c) => c.indexable).map((c) => c.slug));
  const cityOk = new Set(cities.filter((c) => c.indexable && countryOk.has(c.countrySlug)).map((c) => cityKey(c.countrySlug, c.slug)));
  // Tours publicados: con slug, no removidos (missing sigue respondiendo 200) y en una ciudad indexable.
  // REQ-11687 REQ-11753: o una ficha que se indexa sola; no cuenta para el lastmod de su ciudad.
  const live = tours.filter((t): t is typeof t & { slug: string } => !!t.slug && t.status !== "removed" && (cityOk.has(cityKey(t.countrySlug, t.citySlug)) || !!t.standalone));
  const cityLastmod = new Map<string, string | null>();
  // REQ-12264: una pasada por los tours, no una por ciudad.
  const byCity = new Map<string, (typeof live)[number]["contentUpdatedAt"][]>();
  for (const t of live) {
    const k = cityKey(t.countrySlug, t.citySlug);
    const list = byCity.get(k);
    if (list) list.push(t.contentUpdatedAt); else byCity.set(k, [t.contentUpdatedAt]);
  }
  for (const c of cities) {
    const k = cityKey(c.countrySlug, c.slug);
    if (!cityOk.has(k)) continue;
    cityLastmod.set(k, latest([c.guideUpdatedAt, ...(byCity.get(k) ?? [])]));
  }
  return { countryOk, live, cityLastmod, all: latest([...cityLastmod.values()]) };
}

/**
 * REQ-11272: último cambio real del catálogo indexable (YYYY-MM-DD), el mismo lastmod del hub /destinos y de
 * sitemap-destinos.xml. Es la fecha de la home y de /tours, que muestran ese catálogo. Sin datos, null (nunca hoy).
 */
// REQ-11272
export function catalogLastmod(input: CatalogInput): string | null {
  return day(catalogState(input).all);
}

/** REQ-11272: quita de cada lista las URL que ya salieron en una lista anterior (gana el primer sitemap). */
// REQ-11272
export function withoutRepeatedLocs(seen: Set<string>, urls: UrlEntry[]): UrlEntry[] {
  return urls.filter((u) => (seen.has(u.loc) ? false : (seen.add(u.loc), true)));
}

// REQ-102
export function urlsetXml(urls: UrlEntry[]): string {
  // REQ-663: el espacio xhtml solo si alguna URL lleva alternates (sin la bandera, el XML es el de siempre).
  const ns = urls.some((u) => u.alternates) ? `${NS} ${XHTML}` : NS;
  return `${HEAD}<urlset ${ns}>\n${urls.map((u) => `<url><loc>${esc(u.loc)}</loc>${lm(u.lastmod)}${alt(u.alternates)}</url>`).join("\n")}\n</urlset>\n`;
}

// REQ-102
export function sitemapIndexXml(entries: UrlEntry[]): string {
  return `${HEAD}<sitemapindex ${NS}>\n${entries.map((e) => `<sitemap><loc>${esc(e.loc)}</loc>${lm(e.lastmod)}</sitemap>`).join("\n")}\n</sitemapindex>\n`;
}

// REQ-102
// REQ-276: `extraIndex` suma otros sitemaps al índice (p. ej. sitemap-paginas.xml); vacío = igual que antes.
export function buildSitemaps({ siteUrl, countries, cities, tours, atracciones = [], trips = [], pages = [], hubLangs, primeraPieza = true, maxUrlsPerFile = SITEMAP_MAX_URLS }: SitemapInput, extraIndex: UrlEntry[] = []): { index: string; files: Record<string, string> } {
  const site = siteUrl.replace(/\/+$/, "");
  const abs = (p: string) => `${site}${p}`;
  // REQ-663: una entrada por idioma indexable con sus alternates; sin `langs`, la de siempre.
  const expand = (path: string, lastmod: string | null, langs?: readonly SupportedLanguage[]): UrlEntry[] => localeEntries(site, path, lastmod, langs);
  const langsOf = new Map<string, readonly SupportedLanguage[] | undefined>();
  for (const c of countries) langsOf.set(`p:${c.slug}`, c.langs);
  for (const c of cities) langsOf.set(`c:${c.countrySlug}/${c.slug}`, c.langs);
  const { countryOk, live, cityLastmod, all } = catalogState({ countries, cities, tours });
  const countryLastmod = (pais: string) => latest([...cityLastmod].filter(([k]) => k.startsWith(`${pais}/`)).map(([, v]) => v));
  // REQ-11272: ningún <loc> se repite entre los sitemaps hijos.
  const seen = new Set<string>();

  const destinos: UrlEntry[] = [
    ...(primeraPieza ? [{ loc: abs(ROUTES.primeraPieza), lastmod: day(all) }] : []), // REQ-11112
    ...expand(ROUTES.destinos, day(all), hubLangs),
    ...(countryOk.size ? REGIONES.flatMap((r) => expand(regionPath(r), day(all), hubLangs)) : []), // REQ-11609
    ...[...countryOk].flatMap((p) => expand(countryPath(p), day(countryLastmod(p)), langsOf.get(`p:${p}`))),
    ...[...cityLastmod].flatMap(([k, v]) => { const [p, c] = k.split("/"); return expand(cityPath(p, c), day(v), langsOf.get(`c:${k}`)); }),
    ...atracciones.flatMap((a) => expand(a.path, day(a.updatedAt), a.langs)), // REQ-11579
  ];
  const files: Record<string, string> = { "sitemap-destinos.xml": urlsetXml(withoutRepeatedLocs(seen, destinos)) };
  const index: UrlEntry[] = [{ loc: abs("/sitemap-destinos.xml"), lastmod: day(all) }];

  for (const pais of new Set([...countryOk, ...live.map((t) => t.countrySlug)])) { // REQ-11753: también el país con fichas que se indexan solas
    const mine = live.filter((t) => t.countrySlug === pais);
    if (!mine.length) continue;
    // REQ-11198: partes de `maxUrlsPerFile` <url>; una ficha con sus idiomas nunca se parte entre dos archivos.
    const max = Math.max(1, Math.floor(maxUrlsPerFile));
    const parts: { urls: UrlEntry[]; lastmods: string[] }[] = [];
    for (const t of mine) {
      const urls = withoutRepeatedLocs(seen, expand(tourPath(t.countrySlug, t.citySlug, t.slug), day(t.contentUpdatedAt), t.langs));
      if (!urls.length) continue;
      const cur = parts.at(-1);
      if (!cur || (cur.urls.length && cur.urls.length + urls.length > max)) parts.push({ urls: [...urls], lastmods: [t.contentUpdatedAt] });
      else { cur.urls.push(...urls); cur.lastmods.push(t.contentUpdatedAt); }
    }
    parts.forEach((p, i) => {
      const name = i === 0 ? `sitemap-tours-${pais}.xml` : `sitemap-tours-${pais}-${i + 1}.xml`;
      files[name] = urlsetXml(p.urls);
      index.push({ loc: abs(`/${name}`), lastmod: day(latest(p.lastmods)) });
    });
  }
  index.push(...extraIndex);
  // REQ-11272: sitemap-paginas.xml en el mismo armado (sin repetir URLs); lastmod del índice = REQ-1341.
  const paginas = withoutRepeatedLocs(seen, pages);
  if (paginas.length) {
    files["sitemap-paginas.xml"] = urlsetXml(paginas);
    index.push({ loc: abs("/sitemap-paginas.xml"), lastmod: pagesIndexLastmod(paginas) });
  }
  // REQ-584: viajes con ficha canónica en /viajes, lastmod = updatedAt del viaje.
  const viajes = trips.filter((t) => !seen.has(abs(t.path)));
  const viajesUrls = withoutRepeatedLocs(seen, viajes.flatMap((t) => expand(t.path, day(t.updatedAt), t.langs)) /* REQ-12000 */);
  if (viajesUrls.length) {
    files["sitemap-viajes.xml"] = urlsetXml(viajesUrls);
    index.push({ loc: abs("/sitemap-viajes.xml"), lastmod: day(latest(viajes.map((t) => t.updatedAt))) });
  }
  return { index: sitemapIndexXml(index), files };
}

/** REQ-1341: lastmod de sitemap-paginas.xml en el índice = la fecha más reciente de sus URLs (YYYY-MM-DD); sin fechas, null. */
export function pagesIndexLastmod(entries: readonly UrlEntry[]): string | null {
  const days = entries.map((e) => e.lastmod).filter((d): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}/.test(d)).map((d) => d.slice(0, 10));
  return days.length ? days.reduce((a, b) => (b > a ? b : a)) : null;
}
