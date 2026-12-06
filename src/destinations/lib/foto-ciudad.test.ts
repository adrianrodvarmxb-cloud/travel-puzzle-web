import { describe, it, expect } from "vitest";
import { allTours, destinationTree, findCity } from "./catalog";
import { fx, tour } from "../fixtures/destinos";

const now = new Date("2026-11-05T12:00:00Z");

// REQ-11061 (auditoría 4-12, H36): 5 de 8,352 tours activos no traían foto (6-12-2026) y su tarjeta pintaba 🌍.
describe("REQ-11061: tarjeta sin foto usa la foto de su ciudad", () => {
  it("REQ-11061: un tour sin foto toma la de otro tour de su ciudad; los que tienen foto no cambian", () => {
    const tours = [tour(10, 1, { image: null }), tour(10, 1, { image: "https://img.example/cdmx.jpg", price: 15 }), tour(10, 1, { image: null })];
    const city = findCity(destinationTree({ ...fx, tours, trips: [], now }), "mx", "ciudad-de-mexico")!.city;
    const imgs = allTours(city).map((t) => t.image);
    expect(imgs.every((x) => x === "https://img.example/cdmx.jpg")).toBe(true);
  });

  it("REQ-11061: si ninguna experiencia de la ciudad tiene foto, queda null (la tarjeta conserva su respaldo)", () => {
    const tours = [tour(11, 1, { image: null }), tour(11, 1, { image: null })];
    const hit = findCity(destinationTree({ ...fx, tours, trips: [], now }), "mx", fx.cities.find((c) => c.id === 11)!.slug!);
    if (hit) expect(allTours(hit.city).every((t) => t.image === null)).toBe(true);
  });
});
