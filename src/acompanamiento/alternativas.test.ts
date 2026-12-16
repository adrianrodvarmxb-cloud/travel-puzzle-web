import { describe, it, expect, vi } from "vitest";
import { alternativasPara, type AlternativasDeps } from "./alternativas";

const site = "https://travelpuzzle.com.mx";
function deps(o: Partial<AlternativasDeps> = {}): AlternativasDeps {
  return {
    site,
    solicitud: vi.fn(async () => ({ tripId: "tour_1", language: "es" })),
    tour: vi.fn(async (id: string) => (id === "tour_1" ? { id: "tour_1", slug: "city-tour-ba", cityId: 7, cityName: "Buenos Aires", country: "AR" } : null)),
    trip: vi.fn(async () => ({ id: "trip_1", slug: "patagonia", countries: ["AR"], cities: ["El Calafate"] })),
    toursDeCiudad: vi.fn(async () => [{ titulo: "Delta del Tigre", url: "/tours/t2", proveedor: "tangol" }, { titulo: "Free tour", url: "/tours/f", proveedor: "freetour" }]),
    viajesDe: vi.fn(async () => [{ titulo: "Tango show", url: "/viajes/argentina/tango" }]),
    ...o,
  };
}

describe("REQ-11360: carga de alternativas y calendario de la misma ficha", () => {
  it("REQ-11360: tour de Tangol → calendario /reservar/<slug> y alternativas de la ciudad sin FREETOUR", async () => {
    expect(await alternativasPara("SOL-1", deps())).toEqual({
      calendarioUrl: `${site}/reservar/city-tour-ba`,
      alternativas: [{ titulo: "Delta del Tigre", url: `${site}/tours/t2` }, { titulo: "Tango show", url: `${site}/viajes/argentina/tango` }],
    });
  });
  it("REQ-11360: viaje bajo solicitud → su ficha como calendario y viajes del lugar; sin solicitud o con error → null", async () => {
    const r = await alternativasPara("SOL-1", deps({ solicitud: vi.fn(async () => ({ tripId: "trip_1", language: "es" })) }));
    expect(r?.calendarioUrl).toBe(`${site}/viajes/argentina/patagonia`);
    expect(r?.alternativas).toEqual([{ titulo: "Tango show", url: `${site}/viajes/argentina/tango` }]);
    expect(await alternativasPara("X", deps({ solicitud: vi.fn(async () => null) }))).toBeNull();
    expect(await alternativasPara("X", deps({ solicitud: vi.fn(async () => { throw new Error("D1"); }) }))).toBeNull();
  });
});
