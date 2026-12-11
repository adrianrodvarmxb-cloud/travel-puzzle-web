import { describe, it, expect } from "vitest";
import { destinationTree, allTours } from "./catalog";
import { fx, tour } from "../fixtures/destinos";
import { cityPage, countryPage, primeraPiezaPage, sitemapInput } from "./page-model";
import { buildSitemaps } from "@/seo/lib/sitemaps";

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

// REQ-11197 reemplaza a REQ-11112 y REQ-11113 en lo que toca a FREETOUR: con su permiso escrito (7-12-2026) y la decisión
// del PO (10-12-2026), /la-primera-pieza y las fichas de FREETOUR son indexables y entran a los sitemaps. Lo demás sigue:
// ninguna página noindex ni URL repetida en los sitemaps.
describe("REQ-11197: /la-primera-pieza indexable y en el sitemap aunque muestre contenido de FREETOUR", () => {
  it("REQ-11197: con tarjetas de FREETOUR, la página es indexable y entra a sitemap-destinos.xml", () => {
    const p = primeraPiezaPage(tree, site);
    expect(p.groups.flatMap((g) => g.tours).some((t) => (t.providerId ?? "freetour") === "freetour")).toBe(true);
    expect(p.meta.index).toBe(true);
    expect(buildSitemaps(sitemapInput(tree, site)).files["sitemap-destinos.xml"]).toContain(`${site}/la-primera-pieza</loc>`);
  });
  it("REQ-11112: sin tarjetas de FREETOUR sigue la regla de antes (indexable si algún país lo es) y está en el sitemap", () => {
    const p = primeraPiezaPage(onlyOthers, site);
    expect(p.groups.length).toBeGreaterThan(0);
    expect(p.meta.index).toBe(true);
    expect(buildSitemaps(sitemapInput(onlyOthers, site)).files["sitemap-destinos.xml"]).toContain(`${site}/la-primera-pieza</loc>`);
  });
});

describe("REQ-11197 / REQ-11113: fichas de FREETOUR en los sitemaps; ninguna página noindex ni URL repetida", () => {
  for (const [name, t] of [["mezcla", tree], ["sin FREETOUR", onlyOthers]] as const) {
    for (const locales of [false, true]) {
      it(`REQ-11197: ${name}${locales ? " con LOCALE_URLS_ENABLED" : ""}: fichas de FREETOUR de ciudades indexadas, sin noindex y sin URLs repetidas`, () => {
        const urls = locs(buildSitemaps(sitemapInput(t, site, { locales })).files);
        expect(urls.length).toBeGreaterThan(0);
        expect(new Set(urls).size).toBe(urls.length);
        const strip = (u: string) => u.replace(site, "").replace(/^\/en(?=\/)/, "");
        const paths = new Set(urls.map(strip));
        // Fichas de FREETOUR (o sin proveedor conocido) en una ciudad indexada: sí entran.
        const ft = t.flatMap((c) => (c.indexable ? c.cities.filter((ci) => ci.indexed) : []).flatMap((ci) => allTours(ci).filter((x) => x.kind !== "own" && (x.providerId ?? "freetour") === "freetour").map((x) => x.href)));
        if (name === "mezcla") expect(ft.length).toBeGreaterThan(0);
        for (const h of ft) expect(paths.has(h), h).toBe(true);
        // Páginas cuyo modelo dice noindex: nunca.
        const noindex = [
          ...(primeraPiezaPage(t, site).meta.index ? [] : ["/la-primera-pieza"]),
          ...t.filter((c) => !countryPage(c, site).meta.index).map((c) => c.href),
          ...t.flatMap((c) => c.cities.filter((ci) => !cityPage(c, ci, site).meta.index).map((ci) => ci.href)),
        ];
        if (name === "mezcla") expect(noindex).toEqual(expect.arrayContaining(["/destinos/mx/oaxaca"]));
        for (const h of noindex) expect(paths.has(h), h).toBe(false);
      });
    }
  }
});
