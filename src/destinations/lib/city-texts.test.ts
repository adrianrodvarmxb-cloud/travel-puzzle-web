/** REQ-11427 REQ-11528: tarjetas de la página de ciudad con los textos guardados en el idioma de la página (caída al español). */
import { describe, expect, it } from "vitest";
import { cityTripIds, cityWithTexts, priceLabelIn } from "./city-texts";
import { transportCardIn } from "./transport-copy";
import { cityInLanguage } from "../city-texts";
import type { CityNode, TourCardModel } from "./catalog";
import type { D1Read } from "../repository";

const card = (o: Partial<TourCardModel>): TourCardModel => ({
  id: "t1", href: "/x", title: "Free Historical Tour: Legends of Bruges", provider: null, image: null, isFreeTour: true, price: 0, currency: "EUR",
  rating: null, reviews: 0, duration: null, kind: "free", updatedAt: "2026-12-01T00:00:00.000Z", ...o,
});
const city = (o: Partial<CityNode> = {}): CityNode => ({
  id: 7, slug: "brujas", name: "Bruges", href: "/destinos/be/brujas", guide: null, guideUpdatedAt: null, activeTours: 3, indexableTours: 3, indexed: true,
  freeTours: [card({})], paidTours: [card({ id: "t2", title: "Day Trip to Bruges", isFreeTour: false, kind: "paid", price: 50 })],
  ownTrips: [card({ id: "v1", kind: "own", title: "Brujas guiado desde París", summary: "Día en Brujas con visita guiada.", priceLabel: "Desde EUR €170" })],
  transportTrips: [], ...o,
});
const texts = {
  tours: [
    { tourId: "t1", language: "pt", title: "Free tour histórico: lendas de Bruges" },
    { tourId: "t1", language: "es", title: "Free tour histórico: leyendas de Brujas" },
    { tourId: "t2", language: "es", title: "Excursión a Brujas desde Bruselas" },
  ],
  trips: [{ id: "v1", titleEs: "Brujas guiado desde París", summaryEs: "Día en Brujas con visita guiada.", translations: { pt: { title: { text: "Bruges guiado saindo de Paris", src: "x", manual: false } } } }],
};

describe("REQ-11427: tarjetas de la ciudad en pt/fr/it/de", () => {
  it("REQ-11528 REQ-11427: el tour toma su título en el idioma de la página", () => {
    expect(cityWithTexts(city(), "pt", texts).freeTours[0].title).toBe("Free tour histórico: lendas de Bruges");
  });
  it("REQ-11528 REQ-11427: sin título en el idioma, cae al español (no al inglés)", () => {
    expect(cityWithTexts(city(), "pt", texts).paidTours[0].title).toBe("Excursión a Brujas desde Bruselas");
  });
  it("REQ-11528 REQ-11427: el viaje de agencia lee Trip.translations; el resumen sin traducir queda en español", () => {
    const v = cityWithTexts(city(), "pt", texts).ownTrips[0];
    expect(v.title).toBe("Bruges guiado saindo de Paris");
    expect(v.summary).toBe("Día en Brujas con visita guiada.");
  });
  it("REQ-11528 REQ-11427: el «Desde» del precio del viaje va en el idioma", () => {
    expect(cityWithTexts(city(), "pt", texts).ownTrips[0].priceLabel).toBe("A partir de EUR €170");
    expect(priceLabelIn("Desde MXN $1,200", "de")).toBe("Ab MXN $1,200");
    expect(priceLabelIn("A cotizar", "fr")).toBe("A cotizar");
  });
  it("REQ-11528 REQ-11427: en español e inglés la ciudad no cambia (el árbol ya trae esos títulos)", () => {
    const c = city();
    expect(cityWithTexts(c, "es", texts)).toBe(c);
    expect(cityWithTexts(c, "en", texts)).toBe(c);
  });
  it("REQ-11528 REQ-11427: los ids de viajes de la ciudad salen sin repetir", () => {
    expect(cityTripIds(city())).toEqual(["v1"]);
  });
  it("REQ-11528 REQ-11427: si la base falla, la ciudad sale como hoy (la página no se cae)", async () => {
    const roto = { prepare: () => { throw new Error("D1 saturada"); } } as unknown as D1Read;
    const c = city();
    expect(await cityInLanguage(() => roto, c, "fr")).toBe(c);
  });
  it("REQ-11528 REQ-11427: el lector consulta por ciudad e idioma y aplica los textos", async () => {
    const calls: unknown[][] = [];
    const db: D1Read = { prepare: (sql: string) => ({ bind: (...v: unknown[]) => ({ all: async () => { calls.push([sql, ...v]); return { results: sql.includes("TourTranslation") ? texts.tours : texts.trips.map((t) => ({ ...t, translations: JSON.stringify(t.translations) })) }; } }) }) };
    const out = await cityInLanguage(() => db, city(), "pt");
    expect(calls[0].slice(1)).toEqual([7, "pt"]);
    expect(out.ownTrips[0].title).toBe("Bruges guiado saindo de Paris");
  });
});

describe("REQ-11427: tarjetas de Traslados de la ciudad en el idioma", () => {
  const kiwi = { id: "kiwitaxi", title: "Traslado del aeropuerto a tu hotel", description: "Traslado privado con chofer que te espera con tu nombre a la llegada. Precios en dólares (USD).", chargedByLabel: "Lo reservas con Kiwitaxi", price: null, href: "/traslados", label: "Buscar traslado", external: false };
  it("REQ-11528 REQ-11427: título, descripción, quién cobra y botón en portugués", () => {
    const c = transportCardIn(kiwi, "pt");
    expect(c.title).toBe("Traslado do aeroporto ao seu hotel");
    expect(c.description).toMatch(/^Traslado privado com motorista/);
    expect(c.chargedByLabel).toBe("Você reserva com Kiwitaxi");
    expect(c.label).toBe("Buscar traslado");
  });
  it("REQ-11528 REQ-11427: «A cotizar» y «Pedir a Travel Puzzle» en alemán", () => {
    const c = transportCardIn({ ...kiwi, id: "bigbus", title: "Bus turístico hop-on hop-off", chargedByLabel: "Lo reservas con Travel Puzzle", price: "A cotizar", label: "Pedir a Travel Puzzle", external: true }, "de");
    expect(c.price).not.toBe("A cotizar");
    expect(c.label).toBe("Bei Travel Puzzle anfragen");
    expect(c.chargedByLabel).toBe("Sie buchen bei Travel Puzzle");
  });
  it("REQ-11595: la tarjeta de Big Bus en francés: botón del catálogo traducido y sin «asesor»", () => {
    const c = transportCardIn({ ...kiwi, id: "bigbus", title: "Bus turístico hop-on hop-off", chargedByLabel: "Lo reservas con Big Bus", label: "Ver experiencia", href: "/traslados#transporte-turistico" }, "fr");
    expect(c.label).toBe("Voir l’expérience");
    expect(c.description).not.toMatch(/conseiller/);
  });
  it("REQ-11528 REQ-11427: en español queda igual", () => {
    expect(transportCardIn(kiwi, "es")).toBe(kiwi);
  });
});
