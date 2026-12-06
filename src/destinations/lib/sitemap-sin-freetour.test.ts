import { describe, it, expect } from "vitest";
import { destinationTree, allTours } from "./catalog";
import { fx, tour } from "../fixtures/destinos";
import { cityPage, countryPage, primeraPiezaPage, sitemapInput } from "./page-model";
import { buildSitemaps } from "@/seo/lib/sitemaps";
import { indexableProvider } from "@/seo/lib/enrichment";

const site = "https://travelpuzzle.com.mx";
const now = new Date("2026-11-05T12:00:00Z");
const locs = (files: Record<string, string>) => Object.values(files).flatMap((x) => [...x.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]));

// Mezcla: CDMX con free tours de FREETOUR y de otro proveedor; Cusco (guía propia) solo con FREETOUR; Oaxaca sin indexar.
const mixed = [
  tour(10, 1, { title: "Centro libre (FT)", reviews: 900, providerId: "freetour" }),
  tour(10, 1, { title: "Coyoacán libre (otro)", reviews: 500, providerId: "bemyguest" }),
  tour(10, 1, { title: "Xochimilco", price: 25, reviews: 300, providerId: "bemyguest" }),
  tour(10, 1, { title: "Lucha libre", price: 30, reviews: 50, providerId: "tangol" }),
  tour(10, 1, { title: "Polanco (FT)", price: 15, reviews: 40, providerId: "freetour" }),
  tour(11, 1, { title: "Oaxaca mágico", reviews: 40, providerId: "freetour" }),
  tour(20, 2, { title: "Cusco colonial (FT)", reviews: 700, providerId: "freetour" }),
  tour(20, 2, { title: "Sin proveedor (cuenta como FT)", reviews: 10 }),
];
const tree = destinationTree({ ...fx, tours: mixed, trips: [], now });
const onlyOthers = destinationTree({ ...fx, tours: mixed.filter((t) => t.providerId && t.providerId !== "freetour"), trips: [], now });

describe("REQ-11112: /la-primera-pieza en noindex y fuera del sitemap mientras muestre contenido de FREETOUR", () => {
  it("REQ-11112: con alguna tarjeta de FREETOUR, la página es noindex (follow lo pone toMetadata) y no entra a sitemap-destinos.xml", () => {
    const p = primeraPiezaPage(tree, site);
    expect(p.groups.flatMap((g) => g.tours).some((t) => !indexableProvider(t.providerId ?? "freetour"))).toBe(true);
    expect(p.meta.index).toBe(false);
    expect(buildSitemaps(sitemapInput(tree, site)).files["sitemap-destinos.xml"]).not.toContain("/la-primera-pieza<");
  });
  it("REQ-11112: sin tarjetas de FREETOUR sigue la regla de antes (indexable si algún país lo es) y vuelve al sitemap", () => {
    const p = primeraPiezaPage(onlyOthers, site);
    expect(p.groups.length).toBeGreaterThan(0);
    expect(p.meta.index).toBe(true);
    expect(buildSitemaps(sitemapInput(onlyOthers, site)).files["sitemap-destinos.xml"]).toContain(`${site}/la-primera-pieza</loc>`);
  });
});

describe("REQ-11113: ninguna ficha de FREETOUR ni página noindex en los sitemaps", () => {
  for (const [name, t] of [["mezcla", tree], ["sin FREETOUR", onlyOthers]] as const) {
    for (const locales of [false, true]) {
      it(`REQ-11113: ${name}${locales ? " con LOCALE_URLS_ENABLED" : ""}: sin fichas de FREETOUR, sin noindex y sin URLs repetidas`, () => {
        const urls = locs(buildSitemaps(sitemapInput(t, site, { locales })).files);
        expect(urls.length).toBeGreaterThan(0);
        expect(new Set(urls).size).toBe(urls.length);
        const strip = (u: string) => u.replace(site, "").replace(/^\/en(?=\/)/, "");
        const paths = new Set(urls.map(strip));
        // Fichas de FREETOUR (o sin proveedor conocido): nunca.
        const ft = t.flatMap((c) => c.cities.flatMap((ci) => allTours(ci).filter((x) => x.kind !== "own" && !indexableProvider(x.providerId ?? "freetour")).map((x) => x.href)));
        if (name === "mezcla") expect(ft.length).toBeGreaterThan(0);
        for (const h of ft) expect(paths.has(h), h).toBe(false);
        // Páginas cuyo modelo dice noindex: nunca.
        const noindex = [
          ...(primeraPiezaPage(t, site).meta.index ? [] : ["/la-primera-pieza"]),
          ...t.filter((c) => !countryPage(c, site).meta.index).map((c) => c.href),
          ...t.flatMap((c) => c.cities.filter((ci) => !cityPage(c, ci, site).meta.index).map((ci) => ci.href)),
        ];
        if (name === "mezcla") expect(noindex).toEqual(expect.arrayContaining(["/la-primera-pieza", "/destinos/mx/oaxaca"]));
        for (const h of noindex) expect(paths.has(h), h).toBe(false);
      });
    }
  }
});
