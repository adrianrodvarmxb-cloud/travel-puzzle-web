import { describe, it, expect } from "vitest";
import type { Tour } from "@/types";
import { fromCatalogTour, fromHomeTour, fromTripCard } from "./card-sources";
import type { HomeTour } from "@/home/load";
import type { TripCard } from "@/trips/public-load";

// REQ-11188 (PO, 11-12-2026, «Quitar el operador»; reemplaza a REQ-11118 en las tarjetas): la tarjeta de un proveedor
// no FREETOUR ya no nombra al operador (como Viator, GetYourGuide y Civitatis); el operador se dice en la ficha (REQ-11189).
const tour = { id: "t1", title: "Machu Picchu", brief: null, images: [], titleImageURL: null, destination: "Cusco", duration: "8:00", rating: 4.8, reviewsNumber: 10, price: 100, currency: "USD" } as unknown as Tour;

describe("REQ-11188: la tarjeta no nombra al operador en /tours, inicio, /destinos y viajes", () => {
  it("REQ-11188: /tours: proveedor no FREETOUR → sin operador en la tarjeta", () => {
    const t = { ...tour, provider: "Travel Puzzle", providerId: "tangol", operator: "Tangol Tours" } as Tour;
    expect(fromCatalogTour(t, { lang: "es" }).provider).toBeNull();
    expect(fromCatalogTour(t, { lang: "en" }).provider).toBeNull();
  });
  it("REQ-11188: /tours: FREETOUR igual que antes", () => {
    expect(fromCatalogTour({ ...tour, provider: "Ana", providerId: "freetour", operator: "Ana" } as Tour, { lang: "es" }).provider).toBe("Ana");
  });
  it("REQ-11188: inicio: con la marca operated, sin operador", () => {
    const h = { id: "h", href: "/x", titles: { es: "T" }, cityNames: { es: "Lima" }, image: null, isFree: false, price: 50, currency: "USD", duration: null, rating: null, reviews: 0, provider: "Tangol Tours", operated: true } as unknown as HomeTour;
    expect(fromHomeTour(h, { lang: "es" }).provider).toBeNull();
  });
  it("REQ-11188: viajes de agencia: sin la agencia en la tarjeta", () => {
    const tr = { id: "v", path: "/viajes/x", title: "Bus", image: null, cities: ["Londres"], places: null, durationDays: 1, summary: null, formato: null, price: null, provider: "Big Bus" } as unknown as TripCard;
    expect(fromTripCard(tr, "es", "Desde").provider).toBeNull();
  });
});
