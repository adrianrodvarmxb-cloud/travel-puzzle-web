import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { regionHub } from "./destinos-hub";
import { regionPage } from "./page-model";
import { ALTO_IMPACTO, ALTO_IMPACTO_PATHS, REGIONES, altoImpactoLinks, regionBySlug, regionDePais, regionDePilar, regionLinks, regionTitle } from "./regiones";
import { footerColumns, headerLinks } from "@/layout/lib/nav-model";
import type { CountryNode, CityNode, TourCardModel } from "./catalog";

const card = (image: string | null): TourCardModel => ({ id: "t", href: "/x", title: "t", provider: null, image, isFreeTour: true, price: 0, currency: "EUR", rating: null, reviews: 0, duration: null, kind: "free", updatedAt: "2026-11-01" });
const city = (id: number, slug: string, name: string, tours: number, image: string | null, iso = "x"): CityNode => ({
  id, slug, name, href: `/destinos/${iso}/${slug}`, guide: null, guideUpdatedAt: null,
  activeTours: tours, indexableTours: tours, indexed: true, freeTours: image ? [card(image)] : [], paidTours: [], ownTrips: [], transportTrips: [], names: { es: name, en: name },
});
const country = (id: number, iso2: string, name: string, cities: CityNode[], indexable = true): CountryNode => ({ id, iso2, slug: iso2.toLowerCase(), name, href: `/destinos/${iso2.toLowerCase()}`, indexable, cities, names: { es: name, en: name } });

const tree = [
  country(1, "ES", "España", [city(10, "madrid", "Madrid", 120, "https://img/madrid.jpg", "es")]),
  country(2, "IS", "Islandia", [city(20, "reikiavik", "Reikiavik", 6, "https://img/reik.jpg", "is")]),
  country(3, "EC", "Ecuador", [city(30, "islas-galapagos", "Islas Galápagos", 12, "https://img/gal.jpg", "ec"), city(31, "quito", "Quito", 40, "https://img/quito.jpg", "ec")]),
  country(4, "PE", "Perú", [city(40, "cusco", "Cusco", 80, "https://img/cusco.jpg", "pe")]),
  country(5, "BO", "Bolivia", [city(50, "uyuni", "Uyuni", 0, "https://img/uyuni.jpg", "bo")]),
  country(6, "JP", "Japón", [city(60, "kioto", "Kioto", 9, "https://img/kioto.jpg", "jp")]),
];
const site = "https://travelpuzzle.com.mx";
const base = { labels: { destinos: "Destinos", tours: "Experiencias", transfers: "Traslados", blog: "Blog" }, transfers: true, primeraPieza: true, blog: true };

describe("REQ-11609: regiones para los enlaces bajo «Travel Puzzle» en Google", () => {
  it("REQ-11609: tres regiones (Europa, Sudamérica, Asia), con slug que nunca choca con un país (ISO de 2 letras)", () => {
    expect(REGIONES.map((r) => r.slug)).toEqual(["europa", "sudamerica", "asia"]);
    expect(REGIONES.every((r) => r.slug.length > 2)).toBe(true);
    expect(regionBySlug("pe")).toBeNull();
    expect(regionBySlug("sudamerica")?.continent).toBe("america-sur");
  });

  it("REQ-11609: título con la búsqueda primero, ≤ 60, y página con los países de la región", () => {
    for (const r of REGIONES) for (const l of ["es", "en", "pt", "fr", "de", "it"]) expect(regionTitle(r, l).length).toBeLessThanOrEqual(60);
    expect(regionTitle(REGIONES[0], "es")).toBe("Viajes a Europa desde México | Travel Puzzle"); // con «: circuitos y tours» pasa de 60
    expect(regionTitle(REGIONES[1], "es")).toBe("Viajes a Sudamérica desde México | Travel Puzzle");
    const p = regionPage(tree, REGIONES[1], site, "es");
    expect(p.h1).toBe("Viajes a Sudamérica desde México");
    expect(p.meta).toMatchObject({ canonical: `${site}/destinos/sudamerica`, index: true });
    expect(p.meta.description).toMatch(/^Viajes a Sudamérica desde México: circuitos, tours, free tours y traslados en /);
    expect(p.intro).not.toMatch(/ y [^,]+ y más/); // nunca «Colombia y Chile y más»
    expect(p.crumbs.map((c) => c.href)).toEqual(["/", "/destinos", "/destinos/sudamerica"]);
    const h = regionHub(tree, "es", "america-sur", ALTO_IMPACTO_PATHS);
    expect(h.countries.map((c) => c.name)).toEqual(["Perú", "Ecuador", "Bolivia"]); // de más a menos tours; Europa y Asia no entran
  });

  it("REQ-11609: el menú lleva Europa · Sudamérica · Asia tras Destinos (solo desde lg en escritorio) y «Arma tu viaje» con su bandera", () => {
    const hrefs = headerLinks({ ...base, regiones: regionLinks("es"), armaTuViaje: "Arma tu viaje" });
    expect(hrefs.map((l) => l.href)).toEqual(["/destinos", "/destinos/europa", "/destinos/sudamerica", "/destinos/asia", "/tours", "/traslados", "/arma-tu-viaje", "/blog"]);
    expect(hrefs.filter((l) => l.lgOnly).map((l) => l.label)).toEqual(["Europa", "Sudamérica", "Asia"]);
    expect(headerLinks({ ...base, regiones: regionLinks("es") }).map((l) => l.href)).not.toContain("/arma-tu-viaje");
    expect(headerLinks({ ...base, primeraPieza: false, regiones: regionLinks("es") }).map((l) => l.href)).not.toContain("/destinos/europa");
    expect(readFileSync("src/components/layout/Navbar.tsx", "utf8")).toContain("regiones: regionLinks(language)");
  });
});

describe("REQ-11610: destinos de alto impacto poco usuales", () => {
  it("REQ-11610: en la región salen solo los curados que existen, tienen tours y foto, en el orden de la lista", () => {
    expect(regionHub(tree, "es", "america-sur", ALTO_IMPACTO_PATHS).sorprenden.map((c) => c.name)).toEqual(["Islas Galápagos"]); // Uyuni sin tours no sale
    expect(regionHub(tree, "es", "europa", ALTO_IMPACTO_PATHS).sorprenden.map((c) => c.href)).toEqual(["/destinos/is/reikiavik"]);
    expect(regionHub(tree, "es", "asia", ALTO_IMPACTO_PATHS).sorprenden.map((c) => c.name)).toEqual(["Kioto"]);
  });

  it("REQ-11610: el pie lleva la columna «Destinos que sorprenden» (6 enlaces) y las regiones en «Explora»", () => {
    expect(ALTO_IMPACTO.every((d) => /^[a-z]{2}\/[a-z0-9-]+$/.test(d.path) && d.es && d.en)).toBe(true);
    const cols = footerColumns({ ...base, lang: "es", pages: {}, helpEnabled: false, regiones: regionLinks("es"), sorprenden: altoImpactoLinks("es") });
    const col = cols.find((c) => c.title === "Destinos que sorprenden")!;
    expect(col.links).toHaveLength(6);
    expect(col.links[0]).toEqual({ href: "/destinos/ec/islas-galapagos", label: "Islas Galápagos" });
    expect(cols[0].links.map((l) => l.href)).toContain("/destinos/asia");
    expect(footerColumns({ ...base, lang: "es", pages: {}, helpEnabled: false }).map((c) => c.title)).not.toContain("Destinos que sorprenden");
  });

  it("REQ-11955: país y guía pilar saben a qué región pertenecen; lo que no tiene página de región, ninguna", () => {
    expect(["FR", "pe", "JP", "MX", "EG"].map((c) => regionDePais(c)?.slug ?? null)).toEqual(["europa", "sudamerica", "asia", null, null]);
    expect(["europa", "chile", "china", "mexico"].map((p) => regionDePilar(p)?.slug ?? null)).toEqual(["europa", "sudamerica", "asia", null]);
    expect(readFileSync("src/app/destinos/[pais]/page.tsx", "utf8")).toContain("regionDePais(country.iso2)");
    expect(readFileSync("src/app/blog/[pilar]/page.tsx", "utf8")).toContain("regionDePilar(d.pillar.slug)");
  });

  it("REQ-11957: el artículo enlaza la página de su ciudad o, sin ciudad, la de su región", () => {
    const src = readFileSync("src/app/blog/[pilar]/[slug]/page.tsx", "utf8");
    expect(src).toContain("label: hubCopy(d.lang).cityList(lugar.name)");
    expect(src).toContain("regionDePilar(d.post.pillar)");
  });
});
