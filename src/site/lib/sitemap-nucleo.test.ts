import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { corePagesUrls } from "./sitemap";
import { urlsetXml } from "@/seo/lib/sitemaps";

const site = "https://travelpuzzle.com.mx";
const locs = (o: Parameters<typeof corePagesUrls>[0]) => corePagesUrls(o).map((u) => u.loc);

// REQ-11281: como en Valor Proyectos (REQ-012, REQ-108: «el sitemap tiene todas las páginas»), toda página indexable
// del sitio está en un sitemap. Hoy faltaban el inicio, /tours, /traslados, /ayuda y los legales.
describe("REQ-11281: sitemap-paginas.xml con el núcleo del sitio", () => {
  it("REQ-11281: sin URLs por idioma, inicio, /tours, /traslados, /ayuda, /terminos y /privacidad sin lastmod inventado", () => {
    const urls = corePagesUrls({ siteUrl: `${site}/`, locales: false, help: true, transfers: true });
    expect(urls.map((u) => u.loc)).toEqual([`${site}/`, `${site}/tours`, `${site}/traslados`, `${site}/ayuda`, `${site}/terminos`, `${site}/privacidad`]);
    expect(urls.every((u) => u.lastmod === null && !u.alternates)).toBe(true);
  });

  it("REQ-11281: con URLs por idioma, inicio, /tours y /traslados en es y en con hreflang recíproco y x-default = español", () => {
    const urls = corePagesUrls({ siteUrl: site, locales: true, help: true, transfers: true });
    expect(urls.map((u) => u.loc).slice(0, 6)).toEqual([`${site}/`, `${site}/en`, `${site}/tours`, `${site}/en/tours`, `${site}/traslados`, `${site}/en/traslados`]);
    const home = urls.filter((u) => u.loc === `${site}/` || u.loc === `${site}/en`);
    for (const u of home) expect(u.alternates).toEqual({ es: `${site}/`, en: `${site}/en`, "x-default": `${site}/` });
    // pt/fr/it/de van con noindex (REQ-662): no entran.
    expect(urls.some((u) => /\/(pt|fr|it|de)(\/|$)/.test(u.loc))).toBe(false);
    // ayuda y legales solo existen en español.
    expect(urls.map((u) => u.loc).slice(6)).toEqual([`${site}/ayuda`, `${site}/terminos`, `${site}/privacidad`]);
  });

  it("REQ-11281: /ayuda solo con la ayuda visible y /traslados solo si la página existe (apagadas responden 404)", () => {
    expect(locs({ siteUrl: site, locales: false, help: false, transfers: false })).toEqual([`${site}/`, `${site}/tours`, `${site}/terminos`, `${site}/privacidad`]);
  });

  it("REQ-11281: el XML lleva los alternates con el espacio xhtml", () => {
    const xml = urlsetXml(corePagesUrls({ siteUrl: site, locales: true, help: true, transfers: true }));
    expect(xml).toContain(`<loc>${site}/</loc>`);
    expect(xml).toContain('hreflang="en" href="https://travelpuzzle.com.mx/en"');
  });

  it("REQ-11281: sitePagesSitemap suma el núcleo antes de las páginas institucionales, el blog y las guías", () => {
    const src = readFileSync("src/site/server.ts", "utf8");
    expect(src).toContain("corePagesUrls({");
    expect(src).toMatch(/return \[\.\.\.core, \.\.\.sitePagesUrls\(/);
  });
});
