import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import type { TripCard } from "@/trips/public-load";
import { matchesToursFilter } from "@/trips/lib/public";
import { experienciasDisponibles } from "./available";
import { EMPTY_EXTRA, parseExtraFilters } from "./extra-filters";
import { packTripsForBrowser, unpackTripsInBrowser } from "./own-trips-compact";
import {
  isCompactTrips, ownTripsFirstPaint, ownTripsLang, ownTripsQueryFromParams, ownTripsUrl, ownTripsView,
  parseToursKind, viewFromFirstPaint, type OwnTripsQuery,
} from "./own-trips-view";

const NOTE = "Tipo de cambio FIX Banxico 01/12/2026: 19.6533";
const card = (i: number, over: Partial<TripCard> = {}): TripCard => ({
  id: `t${i}`, path: `/viajes/malasia/viaje-${i}-tas-my-c06-${i}`, code: `TAS-MY-C06-${i}`, kind: (["circuito", "tour", "unica"] as const)[i % 3],
  title: `Viaje ${i} ${i % 4 === 0 ? "Roma" : "Borneo"}`, summary: "Circuito regular.", image: `/api/viajes/foto/trips/${i}.jpg`,
  countries: [i % 2 ? "MY" : "IT"], places: "Lugar", cities: [i % 2 ? "Kuala Lumpur" : "Roma"], durationDays: (i % 7) + 1,
  price: { main: "MXN $33,372", original: "USD $1,698", rateNote: NOTE },
  priceFrom: 100 + i * 10, priceFromEur: 90 + i * 10, languages: ["es"], dates: ["2027-01-06", "2027-01-07"], group: "varios-dias",
  freeCancel: i % 2 === 0, private: false, hotelPickup: false, createdAt: 1793957444311, durationMinutes: ((i % 7) + 1) * 1440,
  agencyId: "ag", dayTrip: false, mapPoint: { lat: 2.7, lng: 101.7 }, currency: "USD", provider: "Turismo Asiático",
  formato: (["circuito", "visita-guiada", "traslado", "caminata"] as const)[i % 4],
  ...over,
});
const many = (n: number) => Array.from({ length: n }, (_, i) => card(i));
const query = (over: Partial<OwnTripsQuery> = {}): OwnTripsQuery => ({ countryCode: null, kind: "all", extra: EMPTY_EXTRA, taxonomy: true, ...over });

/** Lo que ToursPageClient calculaba antes en línea (líneas 382–397 y 423, 458 de main). */
function antes(trips: TripCard[], q: OwnTripsQuery) {
  const formatCounts: Record<string, number> = {};
  if (q.taxonomy) for (const trip of trips.filter((x) => matchesToursFilter(x, { countryCode: q.countryCode, kind: "all", search: q.search, cityName: q.cityName, minPrice: q.minPrice, maxPrice: q.maxPrice, ...q.extra, formatos: [] }))) {
    if (trip.formato) formatCounts[trip.formato] = (formatCounts[trip.formato] ?? 0) + 1;
  }
  const ownMatches = trips.filter((t) => matchesToursFilter(t, { countryCode: q.countryCode, kind: q.taxonomy ? "all" : q.kind, search: q.search, cityName: q.cityName, minPrice: q.minPrice, maxPrice: q.maxPrice, ...q.extra }));
  return { formatCounts, ownMatches, available: experienciasDisponibles(0, ownMatches), kinds: trips.map((t) => t.kind) };
}

const QUERIES: OwnTripsQuery[] = [
  query(),
  query({ taxonomy: false, kind: "circuito" }),
  query({ countryCode: "IT", search: "roma" }),
  query({ minPrice: 200, maxPrice: 900, extra: { ...EMPTY_EXTRA, formatos: ["circuito"] } }),
  query({ extra: { ...EMPTY_EXTRA, freeCancel: true }, cityName: "Roma" }),
];

describe("REQ-11307: /tours manda solo lo que pinta la primera vez (viajes propios)", () => {
  it("REQ-11307: ownTripsView da lo mismo que el cálculo en línea de antes (lista, conteos, formatos y tipos)", () => {
    const trips = many(60);
    for (const q of QUERIES) {
      const v = ownTripsView(trips, q);
      const a = antes(trips, q);
      expect(v.matches).toEqual(a.ownMatches);
      expect(v.matchCount).toBe(a.ownMatches.length);
      expect(v.available).toBe(a.available);
      expect(v.formatCounts).toEqual(a.formatCounts);
      expect(Object.keys(v.formatCounts)).toEqual(Object.keys(a.formatCounts)); // mismo orden de los chips
      expect(v.total).toBe(trips.length);
      expect(new Set(v.kinds)).toEqual(new Set(a.kinds));
    }
  });

  it("REQ-11307: sin taxonomía no hay conteos por formato", () => {
    expect(ownTripsView(many(10), query({ taxonomy: false })).formatCounts).toEqual({});
  });

  it("REQ-11307: la primera pintura del navegador es idéntica a la vista con la lista completa, recortada a 24", () => {
    const cards = many(246);
    const seen = unpackTripsInBrowser(packTripsForBrowser(cards)); // lo que el navegador tenía antes
    for (const q of QUERIES) {
      const first = viewFromFirstPaint(JSON.parse(JSON.stringify(ownTripsFirstPaint(cards, q))));
      const full = ownTripsView(seen, q);
      expect(first.matches).toEqual(full.matches.slice(0, 24));
      expect({ ...first, matches: [] }).toEqual({ ...full, matches: [] });
    }
  });

  it("REQ-11307: con 246 viajes, la primera pintura pesa menos de una cuarta parte que la lista completa", () => {
    const cards = many(246);
    const full = JSON.stringify(packTripsForBrowser(cards)).length;
    const first = JSON.stringify(ownTripsFirstPaint(cards, query())).length;
    expect(first).toBeLessThan(full / 4);
    expect(ownTripsFirstPaint(cards, query()).visible.trips).toHaveLength(24);
  });

  it("REQ-11307: los filtros de la URL se leen como en el primer render de ToursPageClient (ciudad en null)", () => {
    const q = new URLSearchParams("countryId=7&cityId=3&minPrice=10&maxPrice=50.5&search=roma&tipo=circuito&formato=caminata");
    const r = ownTripsQueryFromParams(q, { countryCodeById: { 7: "IT" }, today: "2026-12-12", taxonomy: true });
    expect(r).toEqual({ countryCode: "IT", kind: "circuito", search: "roma", cityName: null, minPrice: 10, maxPrice: 50.5, extra: parseExtraFilters(q, "2026-12-12", { taxonomy: true }), taxonomy: true });
    const vacio = ownTripsQueryFromParams(new URLSearchParams(""), { countryCodeById: {}, today: "2026-12-12", taxonomy: false });
    expect(vacio).toMatchObject({ countryCode: null, kind: "all", search: undefined, minPrice: undefined, maxPrice: undefined, taxonomy: false });
    expect(ownTripsQueryFromParams(new URLSearchParams("countryId=9"), { countryCodeById: {}, today: "2026-12-12", taxonomy: false }).countryCode).toBeNull();
  });

  it("REQ-11307: ?tipo= como antes: free y los tipos de chip; transporte y basura → todo", () => {
    expect(parseToursKind("free")).toBe("free");
    expect(parseToursKind("unica")).toBe("unica");
    expect(parseToursKind("transporte")).toBe("all");
    expect(parseToursKind("x")).toBe("all");
    expect(parseToursKind(null)).toBe("all");
  });

  it("REQ-11307: ruta de la lista completa, idioma válido y revisión de la forma", () => {
    expect(ownTripsUrl("es")).toBe("/api/tours/viajes?lang=es");
    expect(ownTripsLang("pt")).toBe("pt");
    expect(ownTripsLang("xx")).toBeNull();
    expect(ownTripsLang(null)).toBeNull();
    expect(isCompactTrips(packTripsForBrowser(many(3)))).toBe(true);
    expect(isCompactTrips({ notes: [], trips: [] })).toBe(true);
    expect(isCompactTrips(null)).toBe(false);
    expect(isCompactTrips({ notes: [1], trips: [] })).toBe(false);
    expect(isCompactTrips({ notes: [], trips: [{ id: 1 }] })).toBe(false);
    expect(isCompactTrips({ error: "x" })).toBe(false);
  });

  it("REQ-11307: la página manda la primera pintura (no la lista completa) y existe la ruta GET con la misma compactación", () => {
    const page = readFileSync("src/app/tours/page.tsx", "utf8");
    expect(page).toMatch(/ownTripsFirstPaint=\{ownTripsFirstPaint\(ownTrips, /);
    expect(page).not.toMatch(/ownTripsCompact=\{packTripsForBrowser\(ownTrips\)\}/);
    expect(existsSync("src/app/api/tours/viajes/route.ts")).toBe(true);
    const route = readFileSync("src/app/api/tours/viajes/route.ts", "utf8");
    expect(route).toMatch(/packTripsForBrowser\(toursTrips\(/);
    expect(route).toMatch(/Cache-Control/);
    const client = readFileSync("src/components/tours/ToursPageClient.tsx", "utf8");
    expect(client).toMatch(/whenIdle\(\)/);
    expect(client).toMatch(/viewFromFirstPaint\(/);
  });
});

describe("REQ-11307: tarjetas bajo el pliegue sin maquetar hasta acercarse (content-visibility)", () => {
  it("REQ-11307: content-visibility:auto con alto reservado, nunca en la tarjeta con prioridad", async () => {
    const { DEFER_PAINT_CLASS, DEFER_PAINT_FROM } = await import("./defer-paint");
    expect(DEFER_PAINT_CLASS).toContain("[content-visibility:auto]");
    expect(DEFER_PAINT_CLASS).toMatch(/\[contain-intrinsic-size:auto_\d+px\]/);
    expect(DEFER_PAINT_FROM).toBeGreaterThanOrEqual(1); // la 1.ª (priority) siempre se pinta
    expect(readFileSync("src/components/trips/OwnTripsInTours.tsx", "utf8")).toMatch(/deferPaint=\{i >= DEFER_PAINT_FROM\}/);
    expect(readFileSync("src/components/tours/ToursPageClient.tsx", "utf8")).toMatch(/deferPaint=\{i >= DEFER_PAINT_FROM\}/);
    // En la tarjeta misma (sombra, anillo y hover son suyos y no se recortan), no en un envoltorio.
    expect(readFileSync("src/components/tours/ExperienceCard.tsx", "utf8")).toMatch(/\$\{deferPaint \? ` \$\{DEFER_PAINT_CLASS\}` : ''\}/);
  });
});
