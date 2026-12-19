/**
 * REQ-426: /destinos se agrupa con los 6 continentes de continents.ts, sin continente en la URL;
 * región, atracción ícono, Pueblos Mágicos y biomas siguen tras bandera y sin dato (los biomas, solo como sinónimos de tema).
 * Prueba de caracterización: no cambia lógica.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CONTINENTS, continentOf } from "./continents";
import { destinosHub } from "@/destinations/lib/destinos-hub";
import { cityPath, countryPath, tourPath } from "@/destinations/lib/routes";
import { sitemapInput } from "@/destinations/lib/page-model";
import { buildSitemaps } from "@/seo/lib/sitemaps";
import { REGIONES, regionPath } from "@/destinations/lib/regiones";
import type { CityNode, CountryNode, TourCardModel } from "@/destinations/lib/catalog";
import { DEFAULT_DICTIONARY } from "@/taxonomy/data";
import { TEMAS } from "@/taxonomy/lib/types";

import { expandirWrangler } from "@/site/lib/banderas";
const card = (id: string, href: string): TourCardModel => ({ id, href, title: id, provider: null, image: "https://img/x.jpg", isFreeTour: false, price: 10, currency: "EUR", rating: null, reviews: 0, duration: null, kind: "paid", updatedAt: "2026-11-01" });
const city = (id: number, pais: string, slug: string, tours: number): CityNode => ({
  id, slug, name: slug, href: cityPath(pais, slug), guide: null, guideUpdatedAt: null,
  activeTours: tours, indexableTours: tours, indexed: true, freeTours: [], paidTours: [card(`t${id}`, tourPath(pais, slug, `tour-${id}`))], ownTrips: [], transportTrips: [], names: { es: slug, en: slug },
});
const country = (id: number, iso2: string, slug: string, cities: CityNode[]): CountryNode => ({ id, iso2, slug, name: slug, href: countryPath(slug), indexable: true, cities, names: { es: slug, en: slug } });

// Un país por continente y uno sin continente.
const tree: CountryNode[] = [
  country(1, "MX", "mexico", [city(10, "mexico", "cdmx", 50)]),
  country(2, "PE", "peru", [city(20, "peru", "cusco", 40)]),
  country(3, "ES", "espana", [city(30, "espana", "madrid", 30)]),
  country(4, "JP", "japon", [city(40, "japon", "tokio", 20)]),
  country(5, "MA", "marruecos", [city(50, "marruecos", "marrakech", 10)]),
  country(6, "AU", "australia", [city(60, "australia", "sidney", 5)]),
  country(7, "AQ", "antartida", [city(70, "antartida", "base", 1)]),
];
const CONT = new RegExp(`/(${[...CONTINENTS, "otros", "america", "continente", "continent"].join("|")})(/|$|")`);

function rutas(dir: string, base = dir): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    const rel = p.slice(base.length + 1);
    return statSync(p).isDirectory() ? [rel, ...rutas(p, base)] : [rel];
  });
}

describe("REQ-426: continentes de /destinos y ejes sin dato", () => {
  it("REQ-426: hay exactamente 6 continentes y cada país cae en uno (lo que no tiene continente va a «Otros»)", () => {
    expect(CONTINENTS).toEqual(["america-norte", "america-sur", "europa", "asia", "africa", "oceania"]);
    for (const c of tree.slice(0, 6)) expect(CONTINENTS).toContain(continentOf(c.iso2));
    expect(continentOf("AQ")).toBeNull();
    // Ningún código ISO está en dos continentes (lista de continents.ts).
    const src = readFileSync("src/home/lib/continents.ts", "utf8");
    const bloque = src.slice(src.indexOf("const CODES"), src.indexOf("};", src.indexOf("const CODES")));
    const codigos = [...bloque.matchAll(/"([A-Z ]{2,})"/g)].flatMap((m) => m[1].split(" "));
    expect(codigos.length).toBeGreaterThan(100);
    expect(new Set(codigos).size).toBe(codigos.length);
    for (const c of codigos) expect(CONTINENTS).toContain(continentOf(c));
    const hub = destinosHub(tree, "es");
    expect(hub.continents.map((g) => g.continent)).toEqual([...CONTINENTS, "otros"]);
    // Cada país aparece en un solo grupo.
    const nombres = hub.continents.flatMap((g) => g.countries.map((c) => c.name));
    expect(nombres.sort()).toEqual(tree.map((c) => c.name).sort());
    expect(hub.az.flatMap((g) => g.countries).length).toBe(tree.length);
  });

  it("REQ-426: ninguna ruta de /destinos lleva continente (rutas, enlaces del hub y sitemap de destinos)", () => {
    // Carpetas de la app: /destinos/[pais]/[ciudad]/[slug], sin segmento de continente.
    const dirs = rutas("src/app/destinos").filter((r) => statSync(join("src/app/destinos", r)).isDirectory());
    expect(dirs.sort()).toEqual(["[pais]", join("[pais]", "[ciudad]"), join("[pais]", "[ciudad]", "[slug]")].sort());
    expect(countryPath("mexico")).toBe("/destinos/mexico");
    const hub = destinosHub(tree, "es");
    for (const g of hub.continents) for (const c of g.countries) {
      expect(c.href).toMatch(/^\/destinos\/[a-z0-9-]+$/);
      expect(c.href).not.toMatch(CONT);
    }
    const { index, files } = buildSitemaps(sitemapInput(tree, "https://ejemplo.test"));
    const locs = [index, ...Object.values(files)].flatMap((x) => [...x.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]));
    const destinos = locs.filter((l) => l.includes("/destinos/"));
    expect(destinos.length).toBeGreaterThan(0);
    // REQ-11609 (PO, tarjeta 18-12-2026 «Regiones, como Mega Travel»): las 3 páginas de región son hubs propios
    // (/destinos/europa, /destinos/sudamerica, /destinos/asia); países, ciudades y fichas siguen sin continente.
    const hubsRegion = new Set(REGIONES.map(regionPath));
    expect(destinos.filter((l) => hubsRegion.has(new URL(l).pathname))).toHaveLength(REGIONES.length);
    for (const l of destinos.filter((l) => !hubsRegion.has(new URL(l).pathname))) expect(new URL(l).pathname).not.toMatch(CONT);
  });

  it("REQ-426: región, atracción ícono, Pueblos Mágicos y biomas no se publican; los biomas solo son sinónimos de tema", () => {
    const entorno = (DEFAULT_DICTIONARY.terminos as unknown as { eje: string; slug: string; estado: string; sinonimo_de?: string[] }[]).filter((t) => t.eje === "entorno");
    // Ningún término del eje entorno está activo.
    expect(entorno.filter((t) => t.estado === "activo")).toEqual([]);
    for (const slug of ["region", "atraccion-icono", "pueblos-magicos"]) {
      const t = entorno.find((x) => x.slug === slug);
      expect(t?.estado).toBe("tras_bandera");
      expect(t?.sinonimo_de).toBeUndefined();
    }
    // Biomas: tras bandera y apuntando a temas existentes.
    const biomas = entorno.filter((t) => t.sinonimo_de);
    expect(biomas.map((t) => t.slug).sort()).toEqual(["grutas", "montana", "playa-islas"]);
    for (const b of biomas) {
      expect(b.estado).toBe("tras_bandera");
      for (const tema of b.sinonimo_de!) expect(TEMAS as readonly string[]).toContain(tema);
    }
    // Sin variable que los encienda.
    const w = expandirWrangler(readFileSync("wrangler.jsonc", "utf8"));
    expect(w).not.toMatch(/ENTORNO|REGION|POIS?_|PUEBLOS|BIOMA|LANDMARK|ATRACCION/i);
  });
});
