import { describe, expect, it } from "vitest";
import { discoverPages } from "@/ops/lib/smoke";
import { isFichaPath } from "@/seo/lib/ficha-contract";
import { buildSitemaps } from "@/seo/lib/sitemaps";
import { fx, tour, words } from "../fixtures/destinos";
import { atraccionCopy, atraccionEn, atraccionLangs, atracciones, esAtraccionPath } from "./atracciones";
import { atraccionesDestacadas, etiquetaAtraccion, paginaExacta, sugerirAtracciones } from "@/search/lib/pagina-destino";
import { ATRACCIONES } from "./atracciones-lista";
import { destinationTree } from "./catalog";
import { atraccionPage, sitemapInput } from "./page-model";

const site = "https://travelpuzzle.com.mx";
const now = new Date("2026-12-22T00:00:00Z");
const ciudad = { id: 14, countryId: 1, translations: { es: "San Juan Teotihuacán" }, slug: "san-juan-teotihuacan", guide: words(300), guideUpdatedAt: null, indexableSince: null, failingSince: null };
const arbol = (tours: ReturnType<typeof tour>[]) => destinationTree({ countries: fx.countries, cities: [...fx.cities, ciudad], tours, trips: [], now });
const teo = (over = {}) => tour(14, 1, { title: "Pirámides de Teotihuacán al amanecer", ...over });
const tres = [teo({ providerId: "freetour", titleEn: "Teotihuacan sunrise" }), teo({ providerId: "tangol", price: 40, currency: "USD", updatedAt: "2026-12-01T00:00:00Z" }), tour(10, 1, { title: "Excursión a Teotihuacan", price: 25 })];
const ver = (t: ReturnType<typeof tour>[]) => atraccionEn(arbol(t), "mx", "san-juan-teotihuacan", "piramides-de-teotihuacan");

describe("REQ-11579: página por atracción", () => {
  it("REQ-11579: con 3 tours existe y junta los de cualquier proveedor y ciudad cercana, con costo primero", () => {
    const p = ver([...tres, tour(10, 1, { title: "Centro Histórico" })])!;
    expect(p.tours).toHaveLength(3);
    expect(p.tours.map((t) => t.isFreeTour)).toEqual([false, false, true]);
    expect(p.href).toBe("/destinos/mx/san-juan-teotihuacan/piramides-de-teotihuacan");
  });

  it("REQ-11730: High Line cuenta los títulos con guion («High-Line»), como en el catálogo de Nueva York", () => {
    const { titulo } = ATRACCIONES.find((x) => x.slug === "high-line")!;
    for (const t of ["recorrido a pie por la high-line y hudson yards de nueva york", "excursion urbana gratuita por el high line"]) expect(titulo.test(t)).toBe(true);
  });

  it("REQ-11579: con 2 tours no existe, ni en el sitemap", () => {
    expect(ver(tres.slice(0, 2))).toBeNull();
    expect(sitemapInput(arbol(tres.slice(0, 2)), site).atracciones).toEqual([]);
  });

  it("REQ-11579: si un tour ya usa ese slug, gana la ficha; una atracción fuera de la lista no existe", () => {
    expect(ver([...tres, teo({ slug: "piramides-de-teotihuacan" })])).toBeNull();
    expect(atraccionEn(arbol(tres), "mx", "san-juan-teotihuacan", "otra")).toBeNull();
  });

  it("REQ-11579: título, H1, migas e ItemList con los tours que se ven, y enlace a ciudad y país", () => {
    const m = atraccionPage(ver(tres)!, { country: "México", city: "San Juan Teotihuacán" }, site);
    expect(m.meta.title).toBe("Pirámides de Teotihuacán: tours | Travel Puzzle");
    expect(m.meta.index).toBe(true);
    expect(m.h1).toBe("Pirámides de Teotihuacán: tours y excursiones");
    expect(m.intro).toContain("compara 3 tours y excursiones");
    expect(m.crumbs.map((c) => c.href)).toEqual(["/", "/destinos", "/destinos/mx", "/destinos/mx/san-juan-teotihuacan", "/destinos/mx/san-juan-teotihuacan/piramides-de-teotihuacan"]);
    const lista = (m.jsonLd as { "@type": string; itemListElement: unknown[] }[]).find((x) => x["@type"] === "ItemList")!;
    expect(lista.itemListElement).toHaveLength(3);
    expect([m.conCosto.length, m.libres.length]).toEqual([2, 1]);
  });

  it("REQ-11579: entra al sitemap una vez, con el último cambio de sus tours", () => {
    const xml = buildSitemaps(sitemapInput(arbol(tres), site)).files["sitemap-destinos.xml"];
    expect(xml.split("/piramides-de-teotihuacan</loc>")).toHaveLength(2);
    expect(xml).toContain("/piramides-de-teotihuacan</loc><lastmod>2026-12-01</lastmod>");
  });

  it("REQ-11579: en inglés solo se indexa con 3 o más títulos en inglés; los 6 idiomas llenan sus textos", () => {
    expect(atraccionLangs(ver(tres)!)).toEqual(["es"]);
    const en = ver([1, 2, 3].map((i) => teo({ titleEn: `Teotihuacan ${i}` })))!;
    expect(atraccionLangs(en)).toEqual(["es", "en"]);
    for (const l of ["es", "en", "pt", "fr", "de", "it"] as const) expect(Object.values(atraccionCopy(en, l, "X")).join(" ")).not.toMatch(/[{}]/);
    for (const l of ["es", "en", "pt", "fr", "de", "it"] as const) expect(atraccionCopy(en, l, "San Juan Teotihuacán").titulo.length).toBeLessThanOrEqual(60);
  });

  it("REQ-11579: la lista no repite direcciones y cada nombre coincide con su propia regla", () => {
    expect(new Set(ATRACCIONES.map((a) => `${a.pais}/${a.ciudad}/${a.slug}`)).size).toBe(ATRACCIONES.length);
    for (const a of ATRACCIONES) for (const n of [a.es, a.en]) expect(a.titulo.test(n.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()), n).toBe(true);
  });

  it("REQ-11730: la lista cubre las 306 atracciones que firmó Adri", () => {
    expect(ATRACCIONES.length).toBeGreaterThanOrEqual(306);
  });

  it("REQ-11730: un traslado no cuenta como tour de la atracción", () => {
    expect(ver([...tres.slice(0, 2), teo({ title: "Traslado del aeropuerto a Teotihuacán" })])).toBeNull();
    expect(ver([...tres.slice(0, 2), teo({ title: "Teotihuacán con entradas y traslado" })])!.tours).toHaveLength(3);
  });

  it("REQ-11730: la ciudad enlaza primero la atracción con más tours", () => {
    const t = [1, 2, 3].map(() => tour(10, 1, { title: "Chapultepec" })).concat([1, 2, 3, 4].map(() => tour(10, 1, { title: "Coyoacán" })), [1, 2, 3, 4, 5].map(() => tour(10, 1, { title: "Basílica de Guadalupe" })));
    expect(atracciones(arbol(t), { pais: "mx", ciudad: "ciudad-de-mexico" }).map((a) => a.atraccion.slug)).toEqual(["basilica-de-guadalupe", "coyoacan", "chapultepec"]);
  });

  it("REQ-11579: la enlazan su ciudad y las cercanas de donde salen sus tours; las demás ciudades no", () => {
    for (const c of ["san-juan-teotihuacan", "ciudad-de-mexico"]) expect(atracciones(arbol(tres), { pais: "mx", ciudad: c }).map((a) => a.atraccion.slug)).toEqual(["piramides-de-teotihuacan"]);
    expect(atracciones(arbol(tres), { pais: "mx", ciudad: "cancun" })).toEqual([]);
  });

  it("REQ-11759: la introducción nombra a Mila, no a un asesor, en los 6 idiomas", () => {
    for (const l of ["es", "en", "pt", "fr", "de", "it"] as const) {
      const { intro } = atraccionCopy(ver(tres)!, l, "X");
      expect(intro).toContain("Mila");
      expect(intro).not.toMatch(/asesor|advisor|assessor|conseiller|berat|consulente/i);
    }
  });
  it("REQ-11579: con tours de otras ciudades, la introducción no dice que todos salen de la ciudad", () => {
    expect(atraccionPage(ver(tres)!, { country: "México", city: "San Juan Teotihuacán" }, site).intro).not.toContain("San Juan");
  });

  it("REQ-11579: «Comuna Trece» con letra también es la Comuna 13", () => {
    expect(ATRACCIONES.find((a) => a.slug === "comuna-13")!.titulo.test("tour comuna trece con guias locales")).toBe(true);
  });

  it("REQ-11579: el humo no trata una atracción como ficha de tour", () => {
    expect(esAtraccionPath("/en/destinos/ar/el-calafate/perito-moreno")).toBe(true);
    expect(esAtraccionPath("/destinos/ar/el-calafate/minitrekking-glaciar-perito-moreno")).toBe(false);
    expect(isFichaPath("/destinos/ar/el-calafate/perito-moreno")).toBe(false);
    const from = "/destinos/ar/el-calafate";
    expect(discoverPages([{ from, pattern: "^/destinos/ar/el-calafate/[^/?#]+$", take: 1, required: true }], { [from]: [`${from}/perito-moreno`, `${from}/minitrekking`] }).pages).toEqual([`${from}/minitrekking`]);
  });
});

describe("REQ-11759: buscar un destino o una atracción abre su página", () => {
  const t = arbol([...tres, tour(10, 1, { title: "Coyoacán 1" }), tour(10, 1, { title: "Coyoacán 2" }), tour(10, 1, { title: "Coyoacán 3" })]);
  it("REQ-11759: sugiere la atracción por su nombre, a medias, sin acentos y en inglés", () => {
    for (const q of ["piramides teoti", "Teotihuacan Pyramids", "TEOTIHUACÁN"]) expect(sugerirAtracciones([t], q)[0]?.href, q).toBe("/destinos/mx/san-juan-teotihuacan/piramides-de-teotihuacan");
    expect(sugerirAtracciones([t], "louvre")).toEqual([]);
    expect(sugerirAtracciones([t], "  ")).toEqual([]);
  });
  it("REQ-11759: el nombre exacto de ciudad, país o atracción da su página; otro texto o dos ciudades iguales, la lista", () => {
    expect(paginaExacta([t], "ciudad de mexico")).toBe("/destinos/mx/ciudad-de-mexico");
    expect(paginaExacta([t], "México")).toBe("/destinos/mx");
    expect(paginaExacta([t], "coyoacan")).toBe("/destinos/mx/ciudad-de-mexico/coyoacan");
    expect(paginaExacta([t], "tour en coyoacan")).toBeNull();
    const doble = [{ ...t[0], cities: t[0].cities.map((c) => ({ ...c, name: "Igual" })) }];
    expect(paginaExacta([doble], "igual")).toBeNull();
  });
  it("REQ-11759: el bloque de /destinos no repite una ciudad más de lo permitido", () => {
    expect(atraccionesDestacadas(t, 24, 1).length).toBeLessThanOrEqual(new Set(t.flatMap((c) => c.cities)).size);
    expect(atraccionesDestacadas(t, 1)).toHaveLength(1);
    const con = (es: string) => ({ atraccion: { es, en: es } }) as Parameters<typeof etiquetaAtraccion>[0];
    expect(etiquetaAtraccion(con("Casco Antiguo"), "es", "Panamá")).toBe("Casco Antiguo, Panamá");
    expect(etiquetaAtraccion(con("Castillo de Praga"), "es", "Praga")).toBe("Castillo de Praga");
  });
});
