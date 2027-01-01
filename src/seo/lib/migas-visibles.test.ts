// REQ-11274: /tours pinta migas visibles «Inicio › Experiencias» del MISMO arreglo que alimenta su BreadcrumbList.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { catalogBreadcrumb, catalogCrumbs, crumbsBreadcrumb } from "./listing-ld";
import { hubCopy } from "@/destinations/lib/hub-copy";
import { catalogName } from "@/tours/lib/catalog-name";
import { Breadcrumbs } from "@/components/destinations/Breadcrumbs";
import { ToursHeader } from "@/components/tours/ToursHeader";
import { LanguageProvider } from "@/lib/language-context";

const site = "https://travelpuzzle.com.mx";
const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

/** Nombres y href de las migas pintadas (enlaces y la última, sin enlace). */
function visible(html: string) {
  const nav = html.match(/<nav aria-label="(?:Migas de pan|Breadcrumbs)"[\s\S]*?<\/nav>/)?.[0] ?? "";
  return [...nav.matchAll(/<li[^>]*>[\s\S]*?(?:<a[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>|<span aria-current="page"[^>]*>([^<]+)<\/span>)/g)]
    .map((m) => ({ name: m[2] ?? m[3], href: m[1] ?? null }));
}
type Ld = { itemListElement: { name: string; item: string; position: number }[] };

describe("REQ-11274: migas visibles de /tours de la misma fuente que el BreadcrumbList", () => {
  it("REQ-11274: las migas de /tours son «Inicio › Experiencias» con los textos del menú (es) y «Home › Experiences» (en)", () => {
    expect(catalogCrumbs(hubCopy("es").home, catalogName("es"), "/tours")).toEqual([{ name: "Inicio", href: "/" }, { name: "Experiencias", href: "/tours" }]);
    expect(catalogCrumbs(hubCopy("en").home, catalogName("en"), "/tours").map((c) => c.name)).toEqual([hubCopy("en").home, "Experiences"]);
  });

  it("REQ-11274: el BreadcrumbList de /tours no cambia (sale de las mismas migas)", () => {
    const crumbs = catalogCrumbs("Inicio", "Experiencias", "/tours");
    const ld = catalogBreadcrumb(site, "Inicio", "Experiencias", "/tours");
    expect(ld).toEqual({
      "@context": "https://schema.org", "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Inicio", item: `${site}/` },
        { "@type": "ListItem", position: 2, name: "Experiencias", item: `${site}/tours` },
      ],
    });
    expect(crumbsBreadcrumb(site, crumbs)).toEqual(ld);
  });

  it("REQ-11274: lo visible y el JSON-LD coinciden en nombre, orden y destino", () => {
    const crumbs = catalogCrumbs("Inicio", "Experiencias", "/tours");
    const shown = visible(renderToStaticMarkup(h(Breadcrumbs, { items: crumbs })));
    const ld = crumbsBreadcrumb(site, crumbs) as Ld;
    expect(shown.map((c) => c.name)).toEqual(ld.itemListElement.map((i) => i.name));
    expect(shown[0].href).toBe("/");
    expect(ld.itemListElement.map((i) => i.item.slice(site.length))).toEqual(crumbs.map((c) => c.href));
    expect(shown.at(-1)).toEqual({ name: "Experiencias", href: null }); // la página actual no es enlace
  });

  it("REQ-11274: con el idioma en la URL (/en/tours), visible y JSON-LD apuntan a /en", () => {
    const crumbs = catalogCrumbs(hubCopy("en").home, catalogName("en"), "/tours");
    const html = renderToStaticMarkup(h(LanguageProvider, { initialLanguage: "en", locked: true, children: h(Breadcrumbs, { items: crumbs }) }));
    const ld = crumbsBreadcrumb(site, crumbs, "en") as Ld;
    expect(visible(html)[0]).toEqual({ name: hubCopy("en").home, href: "/en" });
    expect(ld.itemListElement.map((i) => i.item)).toEqual([`${site}/en`, `${site}/en/tours`]);
  });

  it("REQ-11274: el encabezado de /tours pinta las migas que recibe, antes del H1", () => {
    const crumbs = catalogCrumbs("Inicio", "Experiencias", "/tours");
    const html = renderToStaticMarkup(h(LanguageProvider, { initialLanguage: "es", children: h(ToursHeader, { total: 3, search: "", onSearch: () => {}, sort: "relevance", onSort: () => {}, crumbs }) }));
    expect(visible(html).map((c) => c.name)).toEqual(["Inicio", "Experiencias"]);
    expect(html.indexOf('aria-label="Migas de pan"')).toBeLessThan(html.indexOf("<h1"));
    // Sin migas (otros usos del encabezado), nada cambia.
    const sin = renderToStaticMarkup(h(LanguageProvider, { initialLanguage: "es", children: h(ToursHeader, { total: 3, search: "", onSearch: () => {}, sort: "relevance", onSort: () => {} }) }));
    expect(sin).not.toContain("Migas de pan");
  });

  it("REQ-11274: /tours usa un solo arreglo de migas para el JSON-LD y para lo visible", () => {
    const page = read("src/app/tours/page.tsx");
    expect(page).toMatch(/const crumbs = catalogCrumbs\(/);
    expect(page).toMatch(/crumbsBreadcrumb\(siteUrl\(\), crumbs/);
    expect(page).toMatch(/crumbs=\{crumbs\}/);
    expect(read("src/components/tours/ToursPageClient.tsx")).toMatch(/crumbs=\{crumbs\}/);
  });

  it("REQ-11274: /guias, /blog y el pilar del blog arman migas visibles y BreadcrumbList del mismo arreglo", () => {
    const guias = read("src/app/guias/page.tsx");
    expect(guias).toMatch(/crumbsBreadcrumb\(siteUrl\(\), crumbs/);
    for (const f of ["src/app/blog/page.tsx", "src/app/blog/[pilar]/page.tsx"]) {
      const src = read(f);
      expect(src, f).toMatch(/crumbsBreadcrumb\([^)]*crumbs\)/);
      expect(src, f).toMatch(/<PageHeader crumbs=\{crumbs\}/);
    }
  });
});
