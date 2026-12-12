import { describe, expect, it } from "vitest";
import { buildSitemaps, catalogLastmod, localeEntries, type UrlEntry } from "./sitemaps";
import { hubPagesUrls, pagesWithLocales, sitePagesUrls } from "@/site/lib/sitemap";
import { blogSitemapLangs, blogSitemapUrls } from "@/blog/lib/seo";
import { parsePost, type Post } from "@/blog/lib/schema";
import { samplePost } from "@/blog/lib/fixtures";
import { destinationTree } from "@/destinations/lib/catalog";
import { fx, tour } from "@/destinations/fixtures/destinos";
import { sitemapInput } from "@/destinations/lib/page-model";
import { LOCALES } from "@/i18n/lib/locales";
import { sitemapLocs } from "./sitemap-audit";

const site = "https://travelpuzzle.com.mx";
const now = new Date("2026-11-05T12:00:00Z");
const post = (o = {}): Post => { const r = parsePost(samplePost(o)); if (!r.ok) throw new Error(r.error); return r.post; };
const withEn = (p: Post): Post => ({ ...p, en: {} as NonNullable<Post["en"]> });
const P = { providerId: "otro-proveedor" };
const tree = destinationTree({
  ...fx,
  tours: [
    tour(10, 1, { ...P, title: "Centro Histórico", titleEn: "Historic Centre" }),
    tour(10, 1, { ...P, title: "Xochimilco", titleEn: "Xochimilco boats", price: 30, currency: "EUR" }),
    tour(10, 1, { providerId: "freetour", title: "Free tour Zócalo", titleEn: "Zocalo free tour" }),
    tour(20, 2, { title: "Cusco colonial (FT)" }),
  ],
  trips: [],
  now,
});

// El armado real de sitemap-paginas.xml, como lo hace src/site/server.ts.
function pagesFor(locales: boolean, posts: Post[], lastmod: string | null): UrlEntry[] {
  const base = [...hubPagesUrls(site, lastmod), ...sitePagesUrls({ nosotros: true, contacto: true, expertos: true, blog: true }, blogSitemapUrls(posts, site), site)];
  if (!locales) return base;
  const langs: Record<string, readonly ("es" | "en")[] | readonly (typeof LOCALES)[number][]> = { "/": LOCALES, "/tours": LOCALES, ...blogSitemapLangs(posts) };
  return pagesWithLocales(base, site, (p) => langs[p]);
}

describe("REQ-11272: la home y el hub /tours en sitemap-paginas.xml", () => {
  it("REQ-11272: / y /tours entran con el lastmod real del catálogo (el mismo del hub /destinos)", () => {
    const input = sitemapInput(tree, site);
    const lm = catalogLastmod(input);
    expect(lm).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const { index, files } = buildSitemaps({ ...input, pages: pagesFor(false, [], lm) });
    const xml = files["sitemap-paginas.xml"];
    expect(xml).toContain(`<url><loc>${site}/</loc><lastmod>${lm}</lastmod></url>`);
    expect(xml).toContain(`<url><loc>${site}/tours</loc><lastmod>${lm}</lastmod></url>`);
    expect(files["sitemap-destinos.xml"]).toContain(`<loc>${site}/destinos</loc><lastmod>${lm}</lastmod>`);
    expect(index).toContain(`<loc>${site}/sitemap-paginas.xml</loc><lastmod>${lm}</lastmod>`);
  });

  it("REQ-11272: sin fuente real de fecha (catálogo vacío) van sin lastmod; nunca la fecha de hoy", () => {
    expect(catalogLastmod({ countries: [], cities: [], tours: [] })).toBeNull();
    expect(hubPagesUrls(site, null)).toEqual([{ loc: `${site}/`, lastmod: null }, { loc: `${site}/tours`, lastmod: null }]);
    const xml = buildSitemaps({ siteUrl: site, countries: [], cities: [], tours: [], pages: hubPagesUrls(site, null) }).files["sitemap-paginas.xml"];
    expect(xml).toContain(`<url><loc>${site}/</loc></url>`);
    expect(xml).not.toContain("<lastmod>");
  });

  it("REQ-11272: sin páginas no hay sitemap-paginas.xml ni entrada en el índice (como antes)", () => {
    const { index, files } = buildSitemaps({ siteUrl: site, countries: [], cities: [], tours: [], pages: [] });
    expect(files["sitemap-paginas.xml"]).toBeUndefined();
    expect(index).not.toContain("sitemap-paginas.xml");
  });
});

describe("REQ-11272: hreflang en sitemap-paginas.xml con LOCALE_URLS_ENABLED", () => {
  const es = post({ slug: "solo-es", targetTerm: "solo es" });
  const bi = withEn(post({ slug: "bilingue", targetTerm: "bilingue", updatedAt: "2027-03-01" }));

  it("REQ-11272: localeEntries es la misma expansión de destinos y tours (es/en + x-default, recíproca)", () => {
    const e = localeEntries(site, "/", "2026-11-05", LOCALES);
    expect(e.map((u) => u.loc)).toEqual([`${site}/`, `${site}/en`]);
    expect(e[0].alternates).toEqual({ es: `${site}/`, en: `${site}/en`, "x-default": `${site}/` });
    expect(e[1].alternates).toEqual(e[0].alternates);
    expect(localeEntries(site, "/nosotros", null)).toEqual([{ loc: `${site}/nosotros`, lastmod: null }]);
  });

  it("REQ-11272: blogSitemapLangs da es/en solo a lo que tiene versión en inglés, con las mismas rutas del sitemap del blog", () => {
    const langs = blogSitemapLangs([es, bi, post({ slug: "borrador", targetTerm: "borrador", draft: true })]);
    expect(Object.keys(langs).sort()).toEqual(blogSitemapUrls([es, bi], site).map((u) => u.loc.slice(site.length)).sort());
    expect(langs["/blog"]).toEqual(["es", "en"]);
    expect(langs["/blog/china"]).toEqual(["es", "en"]);
    expect(langs["/blog/china/bilingue"]).toEqual(["es", "en"]);
    expect(langs["/blog/china/solo-es"]).toEqual(["es"]);
    expect(blogSitemapLangs([es])["/blog"]).toEqual(["es"]);
  });

  it("REQ-11272: home, /tours y el blog en inglés llevan xhtml:link es/en/x-default; /nosotros, /contacto, /asesores y lo solo-español no lleva inglés", () => {
    const xml = buildSitemaps({ siteUrl: site, countries: [], cities: [], tours: [], pages: pagesFor(true, [es, bi], "2026-11-05") }).files["sitemap-paginas.xml"];
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    const hreflang = (l: string, h: string) => `<xhtml:link rel="alternate" hreflang="${l}" href="${h}"/>`;
    const urlOf = (loc: string) => xml.split("\n").find((l) => l.startsWith(`<url><loc>${loc}</loc>`)) ?? "";
    for (const p of ["", "/tours", "/blog", "/blog/china/bilingue"]) {
      const esUrl = `${site}${p || "/"}`;
      const enUrl = `${site}/en${p}`;
      for (const line of [urlOf(esUrl), urlOf(enUrl)]) {
        expect(line).toContain(hreflang("es", esUrl));
        expect(line).toContain(hreflang("en", enUrl));
        expect(line).toContain(hreflang("x-default", esUrl));
      }
    }
    // Fuera de alcance de idioma (REQ-651): sin hreflang, como hoy.
    for (const p of ["/nosotros", "/contacto", "/asesores"]) {
      expect(urlOf(`${site}${p}`)).toBe(`<url><loc>${site}${p}</loc></url>`);
      expect(xml).not.toContain(`${site}/en${p}<`);
    }
    // Entrada solo en español: igual que una ficha de destinos solo en español (misma función y misma serie que su
    // metadata, localeAlternates con ["es"]): es + x-default, sin inglés ni URL /en.
    const soloEs = urlOf(`${site}/blog/china/solo-es`);
    expect(soloEs).toContain(hreflang("es", `${site}/blog/china/solo-es`));
    expect(soloEs).not.toContain('hreflang="en"');
    expect(xml).not.toContain(`${site}/en/blog/china/solo-es<`);
    // pt/fr/it/de no son indexables (REQ-662): no entran.
    expect(xml).not.toMatch(/hreflang="(pt|fr|it|de)"/);
  });

  it("REQ-11272: con la bandera apagada el XML de páginas no lleva hreflang ni URLs /en", () => {
    const xml = buildSitemaps({ siteUrl: site, countries: [], cities: [], tours: [], pages: pagesFor(false, [es, bi], "2026-11-05") }).files["sitemap-paginas.xml"];
    expect(xml).not.toContain("xhtml");
    expect(xml).not.toContain(`${site}/en`);
  });
});

describe("REQ-11272: ningún <loc> se repite entre los sitemaps hijos", () => {
  const all = (files: Record<string, string>) => Object.values(files).flatMap(sitemapLocs);

  for (const locales of [false, true]) {
    it(`REQ-11272: armado real (destinos, tours, páginas y viajes; bandera de idiomas ${locales ? "encendida" : "apagada"})`, () => {
      const input = sitemapInput(tree, site, { locales });
      const posts = [post(), withEn(post({ slug: "b", targetTerm: "b" }))];
      const { index, files } = buildSitemaps({ ...input, pages: pagesFor(locales, posts, catalogLastmod(input)), trips: [{ path: "/viajes/reino-unido/londres-bus", updatedAt: "2026-11-04T10:00:00Z" }] });
      const locs = all(files);
      expect(locs.length).toBeGreaterThan(10);
      expect(new Set(locs).size).toBe(locs.length);
      // Cada archivo del índice existe y lo que lista el índice no se repite.
      const listed = sitemapLocs(index).map((u) => u.slice(site.length + 1));
      expect(listed.sort()).toEqual(Object.keys(files).sort());
    });
  }

  it("REQ-11272: si una URL ya está en un sitemap anterior, el siguiente no la repite (gana el primero)", () => {
    const input = sitemapInput(tree, site);
    const dup: UrlEntry[] = [{ loc: `${site}/destinos`, lastmod: null }, ...hubPagesUrls(site, null)];
    const tourHref = sitemapLocs(buildSitemaps(input).files["sitemap-tours-mx.xml"])[0];
    const { files } = buildSitemaps({ ...input, pages: dup, trips: [{ path: tourHref.slice(site.length), updatedAt: "2026-11-04T10:00:00Z" }, { path: "/viajes/reino-unido/londres-bus", updatedAt: "2026-11-04T10:00:00Z" }] });
    expect(files["sitemap-destinos.xml"]).toContain(`<loc>${site}/destinos</loc>`);
    expect(files["sitemap-paginas.xml"]).not.toContain(`<loc>${site}/destinos</loc>`);
    expect(files["sitemap-viajes.xml"]).not.toContain(`<loc>${tourHref}</loc>`);
    expect(files["sitemap-viajes.xml"]).toContain(`<loc>${site}/viajes/reino-unido/londres-bus</loc>`);
    const locs = all(files);
    expect(new Set(locs).size).toBe(locs.length);
  });

  it("REQ-11272: un sitemap que queda vacío por repetidos no se publica ni se lista", () => {
    const { index, files } = buildSitemaps({ ...sitemapInput(tree, site), pages: [{ loc: `${site}/destinos`, lastmod: null }] });
    expect(files["sitemap-paginas.xml"]).toBeUndefined();
    expect(index).not.toContain("sitemap-paginas.xml");
  });
});
