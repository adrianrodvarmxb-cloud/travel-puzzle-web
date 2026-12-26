import { describe, it, expect } from "vitest";
import { decideDestinationsRequest } from "./edge";
import { createDestinationsRepo, type D1Read, type DestinationsRepo, type TourPlaceRow } from "./repository";

const place = (over: Partial<TourPlaceRow> = {}): TourPlaceRow => ({
  id: "ck1", slug: "centro-historico", status: "active", title: "Centro Histórico", countrySlug: "mx", citySlug: "ciudad-de-mexico", cityName: "Ciudad de México", cityLive: true, ...over,
});

function repo(over: Partial<DestinationsRepo> = {}): DestinationsRepo {
  return {
    countries: async () => [], cities: async () => [], tours: async () => [], trips: async () => [],
    tourPlaceById: async () => null, tourPlaceBySlug: async () => null, countrySlugWithTours: async () => null,
    tripBySlug: async () => null, citiesOf: async () => [],
    ...over,
  };
}
const go = (path: string, r: DestinationsRepo, search = "") => decideDestinationsRequest(path, new URLSearchParams(search), { repo: r, tripVisible: () => true });

describe("REQ-092: 301 desde URLs viejas, solo si el slug existe", () => {
  it("REQ-092: /tours/{id} con slug → 301 directo a la ficha nueva", async () => {
    expect(await go("/tours/ck1", repo({ tourPlaceById: async () => place() }))).toEqual({ type: "redirect", status: 301, location: "/destinos/mx/ciudad-de-mexico/centro-historico" });
  });

  it("REQ-12398: la fecha, las personas y la opción siguen en la URL nueva; lo demás no", async () => {
    const r = repo({ tourPlaceById: async () => place() });
    expect(await go("/tours/ck1", r, "fecha=2027-01-18&adultos=2&ninos=1&utm=x")).toEqual({ type: "redirect", status: 301, location: "/destinos/mx/ciudad-de-mexico/centro-historico?fecha=2027-01-18&adultos=2&ninos=1" });
  });

  it("REQ-092: sin slug del tour, de la ciudad o del país, no redirige (sigue la URL vieja)", async () => {
    for (const p of [place({ slug: null }), place({ citySlug: null }), place({ countrySlug: null })]) {
      expect(await go("/tours/ck1", repo({ tourPlaceById: async () => p }))).toBeNull();
    }
  });

  it("REQ-092: tour que no existe: no se toca (la página vieja da su 404)", async () => {
    expect(await go("/tours/nope", repo())).toBeNull();
  });

  it("REQ-092: /tours?countryId= → 301 al país solo si tiene ciudades con tours", async () => {
    expect(await go("/tours", repo({ countrySlugWithTours: async () => "pe" }), "countryId=7")).toEqual({ type: "redirect", status: 301, location: "/destinos/pe" });
    expect(await go("/tours", repo(), "countryId=7")).toBeNull();
  });

  it("REQ-092 (gate 4): /viajes/{destino}/{slug} → 301 a su ciudad si la ciudad tiene slug", async () => {
    const r = repo({
      tripBySlug: async () => ({ slug: "teotihuacan", kind: "tour", countries: ["MX"], cities: ["Ciudad de Mexico"] }),
      citiesOf: async () => [{ id: 10, countryId: 1, translations: { es: "Ciudad de México" }, slug: "ciudad-de-mexico", guide: null, guideUpdatedAt: null, indexableSince: null, failingSince: null, iso2: "MX" }],
    });
    expect(await go("/viajes/mexico/teotihuacan", r)).toEqual({ type: "redirect", status: 301, location: "/destinos/mx/ciudad-de-mexico/teotihuacan" });
  });

  it("REQ-092 (gate 4): viaje sin ciudad con slug, oculto o inexistente: no redirige", async () => {
    const trip = { slug: "teotihuacan", kind: "tour", countries: ["MX"], cities: ["Ciudad de Mexico"] };
    expect(await go("/viajes/mexico/teotihuacan", repo({ tripBySlug: async () => trip }))).toBeNull();
    expect(await go("/viajes/mexico/x", repo())).toBeNull();
    const hidden = await decideDestinationsRequest("/viajes/mexico/teotihuacan", new URLSearchParams(), {
      repo: repo({ tripBySlug: async () => trip, citiesOf: async () => [{ id: 10, countryId: 1, translations: { es: "Ciudad de México" }, slug: "ciudad-de-mexico", guide: null, guideUpdatedAt: null, indexableSince: null, failingSince: null, iso2: "MX" }] }),
      tripVisible: () => false,
    });
    expect(hidden).toBeNull();
  });
});

describe("REQ-092: 410 para tours removed", () => {
  it("REQ-092: la ficha nueva de un tour removed responde 410 con enlace a su ciudad", async () => {
    const d = await go("/destinos/mx/ciudad-de-mexico/centro-historico", repo({ tourPlaceBySlug: async () => place({ status: "removed" }) }));
    expect(d).toMatchObject({ type: "gone", status: 410 });
    const u = new URL((d as { path: string }).path, "https://x");
    expect(u.pathname).toBe("/tour-retirado");
    // La página 410 lee título y ciudad de la base por id; la URL no lleva texto (REQ-092, preview PR #128).
    expect(Object.fromEntries(u.searchParams)).toEqual({ id: "ck1" });
  });

  it("REQ-092: la URL vieja de un tour removed también responde 410", async () => {
    expect(await go("/tours/ck1", repo({ tourPlaceById: async () => place({ status: "removed" }) }))).toMatchObject({ type: "gone", status: 410 });
  });

  it("REQ-092: un tour removed sin ciudad con slug también responde 410 (la página enlaza a /destinos)", async () => {
    expect(await go("/tours/ck1", repo({ tourPlaceById: async () => place({ status: "removed", citySlug: null }) }))).toMatchObject({ type: "gone", status: 410 });
  });

  it("REQ-092: tour activo o missing en /destinos: la página lo sirve (200)", async () => {
    expect(await go("/destinos/mx/ciudad-de-mexico/centro-historico", repo({ tourPlaceBySlug: async () => place({ status: "missing" }) }))).toBeNull();
  });

  it("REQ-092: si el slug es de otra ciudad, no se responde 410 aquí", async () => {
    expect(await go("/destinos/pe/lima/centro-historico", repo({ tourPlaceBySlug: async () => place({ status: "removed" }) }))).toBeNull();
  });
});

describe("REQ-092: tour inactivo da 410 (preview PR #128)", () => {
  // Fila tal como la devuelve D1: el sync blindado no reescribe syncStatus de los que ya estaban dados de baja.
  const row = (over: Record<string, unknown> = {}) => ({
    id: "ck9", slug: "tour-viejo", syncStatus: "active", isActive: 0, title: "Tour viejo", iso2: "MX", citySlug: "ciudad-de-mexico", cityTr: "{}", cityLive: 1, ...over,
  });
  const d1 = (r: Record<string, unknown> | null): D1Read => ({ prepare: () => ({ bind: () => ({ all: async () => ({ results: r ? [r] : [] }) }) }) });
  const real = (r: Record<string, unknown> | null) =>
    createDestinationsRepo(d1(r), { cityName: () => "Ciudad de México", tripImage: (k) => k, tripPrice: () => null });

  it("REQ-092: tour inactivo da 410: /tours/{id} con isActive=0 y syncStatus='active' responde 410, no 301", async () => {
    expect(await go("/tours/ck9", real(row()))).toEqual({ type: "gone", status: 410, path: "/tour-retirado?id=ck9" });
  });
  it("REQ-092: tour inactivo da 410 también en su ficha nueva de /destinos", async () => {
    expect(await go("/destinos/mx/ciudad-de-mexico/tour-viejo", real(row()))).toMatchObject({ type: "gone", status: 410 });
  });
  it("REQ-092: tour inactivo sin slug propio: 410 igual (no se queda en la URL vieja)", async () => {
    expect(await go("/tours/ck9", real(row({ slug: null })))).toMatchObject({ type: "gone", status: 410 });
  });
  it("REQ-092: tour activo (isActive=1) sigue con 301 a su ficha nueva", async () => {
    expect(await go("/tours/ck9", real(row({ isActive: 1 })))).toEqual({ type: "redirect", status: 301, location: "/destinos/mx/ciudad-de-mexico/tour-viejo" });
  });
});

describe("REQ-102: sitemap por país", () => {
  it("REQ-102: /sitemap-tours-{pais}.xml se sirve desde su route handler", async () => {
    expect(await go("/sitemap-tours-mx.xml", repo())).toEqual({ type: "rewrite", path: "/sitemaps/tours/mx" });
  });
});

describe("blindaje: si D1 falla, el middleware no rompe la página", () => {
  // REQ-3540 (INC-015) cambia el contrato de REQ-092: el error ya NO se traga aquí. Sale tipado y lo
  // resuelve la raíz (middleware.ts), que reintenta y solo en las URL viejas responde 503 en vez de 200.
  // El blindaje sigue: las páginas reales siguen sirviéndose. Prueba en fallo-de-base-edge.test.ts.
  it("REQ-092 (reemplazado por REQ-3540): el error de la base ya no se convierte en «no hay nada que redirigir»", async () => {
    await expect(go("/tours/ck1", repo({ tourPlaceById: async () => { throw new Error("D1 DB is overloaded"); } }))).rejects.toThrow(/D1 DB is overloaded/);
  });
});

// REQ-11029 (auditoría 4-12, H29): caracterización. La 301 de /tours/{id} ya vivía en el middleware (REQ-092), no en la
// página; verificado en producción el 6-12-2026 (FREETOUR y Tangol con slug → 301; sin slug sigue 200).
describe("REQ-11029: /tours/{id} redirige a la URL canónica de /destinos", () => {
  it("REQ-11029: tour de cualquier proveedor con slug → 301 a /destinos/{pais}/{ciudad}/{slug}", async () => {
    const tangol = place({ id: "786dcb80", slug: "glaciar-perito-moreno-en-privado", countrySlug: "ar", citySlug: "el-calafate" });
    expect(await go("/tours/786dcb80", repo({ tourPlaceById: async () => tangol }))).toEqual({ type: "redirect", status: 301, location: "/destinos/ar/el-calafate/glaciar-perito-moreno-en-privado" });
  });
});
