import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { corePagesUrls, hubPagesUrls, pagesWithLocales, TRANSFERS_PAGE_PATH } from "./sitemap";
import { urlsetXml } from "@/seo/lib/sitemaps";
import { LOCALES } from "@/i18n/lib/locales";

const site = "https://travelpuzzle.com.mx";
const locs = (o: Parameters<typeof corePagesUrls>[0]) => corePagesUrls(o).map((u) => u.loc);

// REQ-11281: como en Valor Proyectos (REQ-012, REQ-108: «el sitemap tiene todas las páginas»), toda página indexable
// del sitio está en un sitemap. La home y /tours ya entran por REQ-11272 (#1136); faltaban /traslados, /ayuda y los legales.
describe("REQ-11281: sitemap-paginas.xml con /traslados, /ayuda y los legales", () => {
  it("REQ-11281: /traslados, /ayuda, /terminos y /privacidad sin lastmod inventado y sin repetir la home ni /tours", () => {
    const urls = corePagesUrls({ siteUrl: `${site}/`, help: true, transfers: true });
    expect(urls.map((u) => u.loc)).toEqual([`${site}/traslados`, `${site}/ayuda`, `${site}/terminos`, `${site}/privacidad`]);
    expect(urls.every((u) => u.lastmod === null && !u.alternates)).toBe(true);
    const hub = new Set(hubPagesUrls(site, null).map((u) => u.loc));
    expect(urls.some((u) => hub.has(u.loc))).toBe(false);
  });

  it("REQ-11281: /ayuda solo con la ayuda visible y /traslados solo si la página existe (apagadas responden 404)", () => {
    expect(locs({ siteUrl: site, help: false, transfers: false })).toEqual([`${site}/terminos`, `${site}/privacidad`]);
    expect(locs({ siteUrl: site, help: true, transfers: false })).toEqual([`${site}/ayuda`, `${site}/terminos`, `${site}/privacidad`]);
  });

  it("REQ-11281: con URLs por idioma, /traslados en es y en con hreflang recíproco y x-default = español; ayuda y legales solo en español", () => {
    const langsOf = (p: string) => (p === TRANSFERS_PAGE_PATH ? LOCALES : undefined);
    const urls = pagesWithLocales(corePagesUrls({ siteUrl: site, help: true, transfers: true }), site, langsOf);
    expect(urls.map((u) => u.loc)).toEqual([`${site}/traslados`, `${site}/en/traslados`, `${site}/ayuda`, `${site}/terminos`, `${site}/privacidad`]);
    const t = { es: `${site}/traslados`, en: `${site}/en/traslados`, "x-default": `${site}/traslados` };
    for (const u of urls.slice(0, 2)) expect(u.alternates).toEqual(t);
    for (const u of urls.slice(2)) expect(u.alternates).toBeUndefined();
    // pt/fr/it/de van con noindex (REQ-662): no entran.
    expect(urls.some((u) => /\/(pt|fr|it|de)(\/|$)/.test(u.loc))).toBe(false);
    const xml = urlsetXml(urls);
    expect(xml).toContain(`<loc>${site}/ayuda</loc>`);
    expect(xml).toContain(`hreflang="en" href="${site}/en/traslados"`);
  });

  it("REQ-11281: sitePagesSitemapEntries suma estas páginas después de la home y /tours, con /traslados en todos los idiomas", () => {
    const src = readFileSync("src/site/server.ts", "utf8");
    expect(src).toContain("corePagesUrls({");
    expect(src).toMatch(/const base = \[\.\.\.hubPagesUrls\(site\(\), o\.catalogLastmod\), \.\.\.core, \.\.\.sitePagesUrls\(/);
    expect(src).toContain("if (transfers) langs[TRANSFERS_PAGE_PATH] = LOCALES;");
  });
});
