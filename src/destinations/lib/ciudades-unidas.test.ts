import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import type { TourAPI } from "@/types";
import { parseCityAliases, resolveCityAlias } from "@/geo/lib/alias";
import { toTourRows } from "@/catalog/lib/tour-rows";
import { toEntry, queryCatalog } from "@/catalog/lib/query";
import { cityLatLng, cityPointsWithFallback } from "@/map/lib/city-pin";
import { placeTrips } from "@/map/lib/trips";
import { crossProviderCity } from "@/tangol/lib/cities";
import { destinationTree, fichaAunEnUnida, findCity, ownTripPlace, type CityRow, type TourRow, type TripRow } from "./catalog";
import { CIUDAD_UNIDA, COORDENADAS_UNIDA, conNombresUnidos } from "./ciudades-unidas";
import { nombreCiudad } from "./ciudad-nombre";

const D1 = vi.hoisted(() => ({ tree: [] as unknown, cities: [] as unknown[], hreflang: true }));
vi.mock("@/lib/prisma", () => ({ getD1: () => ({}) }));
vi.mock("@/cache/edge", () => ({ cached: async () => D1.tree, cacheKey: () => "k", POLICY: {} }));
vi.mock("./load", () => ({}));
vi.mock("../load", () => ({ SITE_URL_DEFAULT: "https://x", loadTree: vi.fn(), destinationsRepo: () => ({ citiesOf: async () => D1.cities }) }));
vi.mock("next/navigation", () => ({
  redirect: (h: string) => { throw new Error(`307 ${h}`); },
  permanentRedirect: (h: string) => { throw new Error(`308 ${h}`); },
}));
import { cityOrRedirect, fichaEnCiudadUnida } from "../server";

// Filas de City en producción (24-12-2026).
const city = (id: number, countryId: number, slug: string, es: string): CityRow => ({ id, countryId, slug, translations: { es, en: es }, guide: null, guideUpdatedAt: null, indexableSince: null, failingSince: null });
const countries = [["CO", 1], ["AR", 2], ["BO", 3], ["UY", 4], ["CL", 5], ["ES", 6], ["DE", 7]].map(([iso2, id]) => ({ id: id as number, code: iso2 as string, iso2: iso2 as string, translations: { es: iso2 } }));
const cities = [
  city(39, 2, "cordoba-ar", "Córdoba (AR)"), city(73, 2, "san-fernando-del-valle-de-catamarca", "San Fernando del Valle de Catamarca"), city(76, 2, "san-juan-ar", "San Juan (AR)"),
  city(317, 3, "la-paz-bo", "La Paz (BO)"), city(786, 5, "santiago", "Santiago"), city(898, 1, "cartagena-co", "Cartagena (CO)"),
  city(4549, 4, "colonia-del-sacramento", "Colonia del Sacramento"), city(5948, 1, "cartagena-de-indias", "Cartagena de Indias"),
  city(9000007, 2, "san-juan", "San Juan"), city(9000013, 2, "cordoba", "Cordoba"), city(9000015, 5, "santiago-de-chile", "Santiago De Chile"),
  city(9000020, 4, "colonia", "Colonia"), city(9000021, 2, "catamarca", "Catamarca"), city(9000031, 3, "la-paz", "La Paz"), city(9000098, 1, "cartagena", "Cartagena"),
  city(11, 6, "cordoba", "Córdoba (ES)"), city(12, 6, "cartagena", "Cartagena (ES)"), city(13, 7, "colonia", "Colonia"),
];
const byId = new Map(cities.map((c) => [c.id, c]));
const tour = (cityId: number, slug: string): TourRow => ({ id: slug, externalId: cityId, slug, cityId, countryId: byId.get(cityId)!.countryId, title: slug, provider: null, price: 10, currency: "EUR", rating: null, reviews: 0, image: null, duration: null, status: "active", isActive: true, updatedAt: "2026-12-24T00:00:00Z" });
const trip = (country: string, c: string, slug: string): TripRow => ({ id: slug, slug, title: slug, image: null, countries: [country], cities: [c], priceLabel: null, updatedAt: "2026-12-24T00:00:00Z" });
const quedan = [...new Set(Object.values(CIUDAD_UNIDA))].filter((id) => byId.has(id));
const viejas = Object.keys(CIUDAD_UNIDA).map(Number).filter((id) => byId.has(id));
const arbol = (tours: TourRow[], trips: TripRow[] = []) => destinationTree({ countries, cities, tours, trips, now: new Date("2026-12-24") });
const despues = [...quedan.map((id) => tour(id, `propio-${id}`)), ...viejas.map((id) => tour(CIUDAD_UNIDA[id], `movido-${id}`))];
const iso = (c: CityRow) => countries.find((x) => x.id === c.countryId)!.iso2;

describe("REQ-12336: una sola página por ciudad", () => {
  it("REQ-12336: los tours de FREETOUR de una ciudad repetida se guardan en la que queda y el registro geo dice lo mismo", () => {
    const aliases = parseCityAliases(readFileSync("src/geo/data/city-aliases.csv", "utf8"));
    const api = (cityId: number) => ({ id: 1, cityId, countryId: 1, price: { value: 1, currency: "EUR" }, length: "02:00", title: {}, URLs: {} }) as unknown as TourAPI;
    for (const [v, q] of Object.entries(CIUDAD_UNIDA)) {
      expect(toTourRows(api(Number(v)), new Date()).tour.cityId).toBe(q);
      if (Number(v) < 9000000) expect(resolveCityAlias("freetour", Number(v), aliases)?.canonicalCityId).toBe(q);
    }
    expect(toTourRows(api(11), new Date()).tour.cityId).toBe(11);
  });

  it("REQ-12336: nada se une en cadena ni cruza de país", () => {
    for (const q of Object.values(CIUDAD_UNIDA)) expect(CIUDAD_UNIDA[q]).toBeUndefined();
    for (const v of viejas) expect(byId.get(v)!.countryId).toBe(byId.get(CIUDAD_UNIDA[v])!.countryId);
  });

  it("REQ-12336: la ciudad unida redirige en los 6 idiomas y su ficha llega a la misma ficha, sin pasar por otra URL unida", async () => {
    const tree = arbol(despues); D1.tree = tree; D1.cities = cities.map((c) => ({ ...c, iso2: iso(c) }));
    expect(viejas.map((v) => [byId.get(v)!.slug, byId.get(CIUDAD_UNIDA[v])!.slug].join(" → ")).sort()).toEqual([
      "cartagena → cartagena-co", "cartagena-de-indias → cartagena-co", "colonia-del-sacramento → colonia", "cordoba-ar → cordoba", "la-paz-bo → la-paz",
      "san-fernando-del-valle-de-catamarca → catamarca", "san-juan-ar → san-juan", "santiago → santiago-de-chile",
    ]);
    const slugsViejos = new Set(viejas.map((v) => `/destinos/${iso(byId.get(v)!).toLowerCase()}/${byId.get(v)!.slug}`));
    for (const v of viejas) {
      const [vieja, nueva] = [byId.get(v)!, byId.get(CIUDAD_UNIDA[v])!];
      const pais = iso(vieja).toLowerCase(), destino = `/destinos/${pais}/${nueva.slug}`;
      D1.cities = cities.filter((c) => c.countryId === vieja.countryId).map((c) => ({ ...c, iso2: iso(c) }));
      expect(slugsViejos.has(destino)).toBe(false);
      for (const lang of ["es", "en", "pt", "fr", "de", "it"] as const) {
        await expect(cityOrRedirect(pais, vieja.slug!, lang, true)).rejects.toThrow(new RegExp(`^308 ${lang === "es" ? "" : `/${lang}`}${destino}$`));
      }
      expect(await fichaEnCiudadUnida(tree, pais, vieja.slug!, `movido-${v}`)).toBe(`${destino}/movido-${v}`);
      expect(await fichaEnCiudadUnida(tree, pais, vieja.slug!, "no-existe")).toBeNull();
    }
  });

  it("REQ-12336: mientras la ciudad vieja tenga tours, no redirige", async () => {
    D1.tree = arbol([tour(786, "a"), tour(9000015, "b")]);
    expect((await cityOrRedirect("cl", "santiago", "es", true))?.city.id).toBe(786);
  });

  it("REQ-12336: recién corrido el sync, la URL nueva no da 404 aunque el árbol en caché sea el de antes", () => {
    const { country, city: nueva } = findCity(arbol([tour(786, "a"), tour(9000015, "b")]), "cl", "santiago-de-chile")!;
    expect(fichaAunEnUnida(country, nueva, "a")?.tour.id).toBe("a");
    expect(fichaAunEnUnida(country, nueva, "b")).toBeNull();
  });

  it("REQ-12336: un viaje de agencia no revive la ciudad unida y sale en la que queda", () => {
    const viajes = [trip("CL", "Santiago", "v-stgo"), trip("CO", "Cartagena", "v-ctg"), trip("CO", "Cartagena de Indias", "v-ind"), trip("UY", "Colonia del Sacramento", "v-col")];
    const all = arbol([], viajes).flatMap((c) => c.cities.map((x) => [x.id, x.ownTrips.map((t) => t.href).sort()]));
    expect(Object.fromEntries(all)).toEqual({
      9000015: ["/destinos/cl/santiago-de-chile/v-stgo"], 898: ["/destinos/co/cartagena-co/v-ctg", "/destinos/co/cartagena-co/v-ind"], 9000020: ["/destinos/uy/colonia/v-col"],
    });
    const refs = cities.map((c) => ({ ...c, iso2: iso(c) }));
    expect(ownTripPlace(viajes[0], refs)?.citySlug).toBe("santiago-de-chile");
    expect([...placeTrips(viajes.map((v) => ({ ...v, meetingPoints: [] })) as never, refs).byCity.keys()].sort()).toEqual([898, 9000015, 9000020]);
  });

  it("REQ-12336: Tangol no vuelve a llenar una ciudad unida", () => {
    const refs = cities.map((c) => ({ ...c, iso2: iso(c), stateCode: null, geonameid: null }));
    expect(crossProviderCity({ externalId: "1", name: "Cartagena", countryCode: "CO" }, refs)).toEqual({ match: 898 });
    expect(crossProviderCity({ externalId: "2", name: "Santiago De Chile", countryCode: "CL" }, refs)).toEqual({ match: 9000015 });
  });

  it("REQ-12336: los homónimos de otro país no se unen", () => {
    const tree = arbol([...despues, tour(11, "es1"), tour(12, "es2"), tour(13, "de1")]);
    expect(tree.find((c) => c.slug === "es")!.cities.map((c) => c.slug).sort()).toEqual(["cartagena", "cordoba"]);
    expect(tree.find((c) => c.slug === "de")!.cities[0]).toMatchObject({ slug: "colonia", name: "Colonia" });
  });

  it("REQ-12336: ningún nombre visible termina en código de país", () => {
    const nodos = arbol(cities.map((c) => tour(c.id, `t-${c.id}`))).flatMap((c) => c.cities);
    for (const n of nodos) for (const s of [n.name, ...Object.values(n.names ?? {}), n.paidTours[0].city]) expect(s).not.toMatch(/\([A-Z]{2}\)$/);
    expect(Object.fromEntries(nodos.filter((n) => quedan.includes(n.id)).map((n) => [n.id, n.name]))).toEqual({
      898: "Cartagena", 9000007: "San Juan", 9000013: "Córdoba", 9000015: "Santiago de Chile", 9000020: "Colonia del Sacramento", 9000021: "Catamarca", 9000031: "La Paz",
    });
    expect(nombreCiudad("Cordoba (ES)")).toBe("Córdoba");
  });

  it("REQ-12336: sin lat/lng en la base, la ciudad que queda conserva pin y zona; con ellas manda la base", () => {
    for (const id of quedan.filter((x) => x >= 9000000)) expect(cityLatLng({ id, lat: null, lng: null })).toEqual(COORDENADAS_UNIDA[id]);
    expect(cityLatLng({ id: 9000015, lat: 1, lng: 2 })).toEqual({ lat: 1, lng: 2 });
    expect(cityLatLng({ id: 1, lat: null, lng: null })).toBeNull();
    const rows = [{ cityId: 9000015, coords: null }];
    expect(cityPointsWithFallback(rows, new Map([[9000015, { id: 9000015, lat: null, lng: null }]]), { CITY_PIN_FALLBACK_ENABLED: "true" })).toHaveLength(1);
  });

  it("REQ-12336: el buscador encuentra la ciudad por su nombre viejo y un filtro guardado con el id viejo sigue sirviendo", () => {
    const tr = new Map<number, unknown>(cities.map((c) => [c.id, JSON.stringify(c.translations)]));
    const e = [["a", 9000015], ["b", 13], ["c", 9000020]].map(([id, cityId]) => toEntry({ id, cityId, countryId: 5, title: "x", cityTr: conNombresUnidos(Number(cityId), tr) }, "es"));
    const ids = (f: object) => queryCatalog(e, f as never, { page: 1, limit: 10 } as never).ids;
    expect(e[0].cityNames).toEqual(["santiago de chile", "santiago"]);
    expect(ids({ search: "Santiago" })).toEqual(["a"]);
    expect(ids({ search: "Colonia del Sacramento" })).toEqual(["c"]);
    expect(ids({ cityId: 786 })).toEqual(["a"]);
  });
});
