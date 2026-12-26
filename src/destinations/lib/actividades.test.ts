import { describe, expect, it } from "vitest";
import { isFichaPath } from "@/seo/lib/ficha-contract";
import { atraccionesDestacadas, paginaExacta, sugerirAtracciones } from "@/search/lib/pagina-destino";
import { fx, tour, words } from "../fixtures/destinos";
import { ACTIVIDADES } from "./actividades-lista";
import { atraccionCopy, atraccionEn, atracciones } from "./atracciones";
import { ATRACCIONES } from "./atracciones-lista";
import { destinationTree } from "./catalog";
import { atraccionPage, sitemapInput } from "./page-model";

const pais = { ...fx.countries[0], id: 900, translations: { es: "Tanzania", en: "Tanzania" }, slug: "tz", iso2: "TZ" };
const ciudad = { id: 901, countryId: 900, translations: { es: "Arusha", en: "Arusha" }, slug: "arusha", guide: words(300), guideUpdatedAt: null, indexableSince: null, failingSince: null };
const arbol = (tours: ReturnType<typeof tour>[]) => destinationTree({ countries: [...fx.countries, pais], cities: [...fx.cities, ciudad], tours, trips: [], now: new Date("2026-12-22T00:00:00Z") });
const s = (title: string) => tour(901, 900, { title, price: 50, providerId: "tangol" });
const tres = [s("Safari a pie por Arusha"), s("Safari de dos días en Tarangire"), s("Excursión al Ngorongoro: safari")];
const ver = (t: ReturnType<typeof tour>[]) => atraccionEn(arbol(t), "tz", "arusha", "safaris");
const LANGS = ["es", "en", "pt", "fr", "de", "it"] as const;

describe("REQ-11799: página por tipo de actividad y ciudad", () => {
  it("REQ-11799: con 3 tours existe; con 2 o con traslados, no", () => {
    expect(ver([...tres, s("Tour de café")])!.tours).toHaveLength(3);
    expect(ver(tres.slice(0, 2))).toBeNull();
    expect(ver([...tres.slice(0, 2), s("Traslado al safari")])).toBeNull();
  });
  it("REQ-11799: título, H1 e intro dicen actividad y ciudad, y no se declara como atracción turística", () => {
    const m = atraccionPage(ver(tres)!, { country: "Tanzania", city: "Arusha" }, "https://travelpuzzle.com.mx");
    expect(m.h1).toBe("Safaris en Arusha");
    expect(m.meta.title).toBe("Safaris en Arusha: 3 opciones | Travel Puzzle");
    expect(m.intro).toContain("¿Buscas safaris en Arusha? Compara 3 tours");
    const tipos = (m.jsonLd as { "@type": string }[]).map((x) => x["@type"]);
    expect(tipos).toContain("ItemList");
    expect(tipos).not.toContain("TouristAttraction");
  });
  it("REQ-11799: los 6 idiomas llenan sus textos y ningún título pasa de 60 con su ciudad", () => {
    for (const l of LANGS) expect(Object.values(atraccionCopy(ver(tres)!, l, "Arusha")).join(" ")).not.toMatch(/[{}]/);
    for (const a of ACTIVIDADES) expect(atraccionCopy({ ...ver(tres)!, atraccion: a }, "es", a.ciudad).titulo.length, `${a.ciudad}/${a.slug}`).toBeLessThanOrEqual(60);
  });
  it("REQ-11799: la introducción nombra a Mila, no a un asesor, en los 6 idiomas", () => {
    for (const l of LANGS) {
      const { intro } = atraccionCopy(ver(tres)!, l, "Arusha");
      expect(intro).toContain("Mila");
      expect(intro).not.toMatch(/asesor|advisor|assessor|conseiller|berat|consulente/i);
    }
  });
  it("REQ-11799: entra al sitemap, la enlaza su ciudad y el buscador la sugiere; el bloque de lugares no", () => {
    const t = arbol(tres);
    expect(sitemapInput(t, "https://travelpuzzle.com.mx").atracciones?.map((a) => a.path)).toEqual(["/destinos/tz/arusha/safaris"]);
    expect(atracciones(t, { pais: "tz", ciudad: "arusha" }).map((a) => a.href)).toEqual(["/destinos/tz/arusha/safaris"]);
    expect(sugerirAtracciones([t], "safari").map((a) => a.href)).toEqual(["/destinos/tz/arusha/safaris"]);
    expect(atraccionesDestacadas(t)).toEqual([]);
    expect(isFichaPath("/destinos/tz/arusha/safaris")).toBe(false);
  });
  it("REQ-11813: la primera tanda son 96 páginas y sin las que se quitaron (Nueva Delhi, Cartagena, París)", () => {
    const tanda = ACTIVIDADES.filter((a) => ["gastronomia", "vino-y-catas", "paseos-en-barco", "clases-y-talleres", "espectaculos"].includes(a.slug));
    expect(tanda).toHaveLength(96);
    const claves = tanda.map((a) => `${a.ciudad}/${a.slug}`);
    expect(claves.filter((c) => c.startsWith("nueva-delhi/") || /^cartagena.*\/(vino|paseos)/.test(c) || c === "paris/espectaculos")).toEqual([]);
  });
  it("REQ-11799: ninguna dirección se repite ni choca con una atracción, y cada nombre cumple su regla", () => {
    const k = (a: { pais: string; ciudad: string; slug: string }) => `${a.pais}/${a.ciudad}/${a.slug}`;
    const todas = [...ATRACCIONES, ...ACTIVIDADES].map(k);
    expect(new Set(todas).size).toBe(todas.length);
    expect(ACTIVIDADES).toHaveLength(262); // 220 de REQ-11799, REQ-11813 y REQ-11821 + 42 de REQ-11900
    for (const a of ACTIVIDADES) for (const n of [a.es, a.en]) expect(a.titulo.test(n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()), n).toBe(true);
  });
  it("REQ-11820: el buscador encuentra la actividad por ciudad, por país o por otra palabra del mismo tipo; Enter abre su página", () => {
    const t = arbol(tres), href = "/destinos/tz/arusha/safaris";
    for (const q of ["safaris en arusha", "safari tanzania", "tour de safari en Arusha", "game drive arusha", "safaricos arusha", "arusha", "safar"]) expect(sugerirAtracciones([t], q).map((a) => a.href), q).toEqual([href]);
    for (const q of ["safari paris", "tanzania", "tours", "museo arusha"]) expect(sugerirAtracciones([t], q), q).toEqual([]);
    expect(paginaExacta([t], "Safaris en Arusha")).toBe(href);
  });
  it("REQ-11900: las excursiones salen de la ciudad: título «desde», sin las que llegan a ella, las de varios días ni las de a pie", () => {
    const e = { ...fx.countries[0], id: 910, translations: { es: "España", en: "Spain" }, slug: "es", iso2: "ES" };
    const c = { ...ciudad, id: 911, countryId: 910, translations: { es: "Sevilla", en: "Seville" }, slug: "sevilla" };
    const x = (title: string) => tour(911, 910, { title, price: 50, providerId: "tangol" });
    const buenas = [x("Excursión a Ronda y los pueblos blancos desde Sevilla"), x("Excursión de un día a Córdoba"), x("Excursión a Cádiz y Jerez")];
    const malas = [x("Excursión a Sevilla desde Málaga"), x("Excursión de tres días desde Sevilla"), x("Excursión a pie por Triana desde Sevilla"), x("Tour de día completo por Sevilla")];
    const t = destinationTree({ countries: [e], cities: [c], tours: [...buenas, ...malas], trips: [], now: new Date("2026-12-22T00:00:00Z") });
    const p = atraccionEn(t, "es", "sevilla", "excursiones")!;
    expect(p.tours.map((y) => y.title).sort()).toEqual(["Excursión a Cádiz y Jerez", "Excursión a Ronda y los pueblos blancos desde Sevilla", "Excursión de un día a Córdoba"]);
    expect(atraccionCopy(p, "es", "Sevilla")).toMatchObject({ h1: "Excursiones desde Sevilla", titulo: "Excursiones desde Sevilla: 3 opciones | Travel Puzzle" });
    expect(atraccionCopy(p, "es", "Sevilla").intro).toContain("¿Buscas excursiones desde Sevilla?");
    expect(atraccionCopy(p, "en", "Seville").h1).toBe("Day trips from Seville");
    for (const q of ["excursiones desde sevilla", "excursiones sevilla", "sevilla excursiones", "day trips from sevilla", "excursiones de un dia sevilla"]) expect(sugerirAtracciones([t], q).map((a) => a.href), q).toEqual(["/destinos/es/sevilla/excursiones"]);
    expect(paginaExacta([t], "Excursiones desde Sevilla")).toBe("/destinos/es/sevilla/excursiones");
  });
});
