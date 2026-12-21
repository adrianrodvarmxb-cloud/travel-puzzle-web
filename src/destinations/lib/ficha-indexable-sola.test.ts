import { describe, expect, it } from "vitest";
import { destinationTree, findCity } from "./catalog";
import { fx, tour } from "../fixtures/destinos";
import { tourStandsAlone, TOUR_MIN_REVIEWS } from "./indexing";
import { tourLangs } from "./locale";
import { sitemapInput, tourPage } from "./page-model";
import { buildSitemaps } from "@/seo/lib/sitemaps";

// REQ-11687: una ficha con ≥10 reseñas se indexa sola aunque su ciudad no cumpla la regla de REQ-1200
// (la página de la ciudad sigue en noindex). El país debe ser indexable (≥1 ciudad indexada).
const site = "https://travelpuzzle.com.mx";
const now = new Date("2026-11-05T12:00:00Z");
const tours = [
  tour(10, 1, { title: "Centro Histórico", titleEn: "Historic Centre", reviews: 900 }),
  tour(10, 1, { title: "Coyoacán", reviews: 500 }),
  tour(10, 1, { title: "Xochimilco", reviews: 300 }),
  tour(11, 1, { title: "Oaxaca mágico", titleEn: "Magic Oaxaca", reviews: 40 }),
  tour(11, 1, { title: "Monte Albán", reviews: 9 }),
  tour(13, 1, { title: "Puebla colonial", reviews: 0 }),
].map((t) => ({ ...t, providerId: "bemyguest" }));
const tree = destinationTree({ ...fx, tours, trips: [], now });
const oax = findCity(tree, "mx", "oaxaca")!;
const pick = (t: string) => [...oax.city.freeTours, ...oax.city.paidTours].find((x) => x.title === t)!;

describe("REQ-11687: ficha con reseñas indexable en ciudad chica", () => {
  it("REQ-11687: el umbral es 10 reseñas", () => {
    expect(TOUR_MIN_REVIEWS).toBe(10);
    expect(tourStandsAlone(10)).toBe(true);
    expect(tourStandsAlone(9)).toBe(false);
    expect(tourStandsAlone(0)).toBe(false);
    expect(tourStandsAlone(null)).toBe(false);
    expect(tourStandsAlone(undefined)).toBe(false);
  });

  it("REQ-11687: en ciudad noindex, la ficha con ≥10 reseñas va con index y la de <10 sigue en noindex", () => {
    expect(oax.city.indexed).toBe(false);
    expect(oax.country.indexable).toBe(true);
    expect(tourPage({ country: oax.country, city: oax.city, tour: pick("Oaxaca mágico"), siteUrl: site, lang: "es" }).meta.index).toBe(true);
    expect(tourPage({ country: oax.country, city: oax.city, tour: pick("Monte Albán"), siteUrl: site, lang: "es" }).meta.index).toBe(false);
  });

  it("REQ-11687: idiomas de la ficha sola: es siempre; en solo con título en inglés (REQ-662)", () => {
    expect(tourLangs(pick("Oaxaca mágico"), oax.city, oax.country)).toEqual(["es", "en"]);
    expect(tourLangs({ ...pick("Oaxaca mágico"), titleEn: "" }, oax.city, oax.country)).toEqual(["es"]);
    expect(tourLangs(pick("Monte Albán"), oax.city, oax.country)).toEqual([]);
  });

  it("REQ-11687: país sin ninguna ciudad indexada = la ficha sigue en noindex", () => {
    const solo = destinationTree({ ...fx, tours: [tour(11, 1, { title: "Solo", reviews: 80, providerId: "bemyguest" })], trips: [], now });
    const s = findCity(solo, "mx", "oaxaca")!;
    expect(s.country.indexable).toBe(false);
    expect(tourPage({ country: s.country, city: s.city, tour: s.city.freeTours[0] ?? s.city.paidTours[0], siteUrl: site, lang: "es" }).meta.index).toBe(false);
  });

  it("REQ-11687: el sitemap del país lleva la ficha sola; la ciudad noindex y la ficha de <10 reseñas no entran", () => {
    const { files } = buildSitemaps(sitemapInput(tree, site));
    const mx = files["sitemap-tours-mx.xml"];
    expect(mx).toContain(pick("Oaxaca mágico").href);
    expect(mx).not.toContain(pick("Monte Albán").href);
    expect(files["sitemap-destinos.xml"]).not.toContain(`${site}/destinos/mx/oaxaca<`);
  });
});
