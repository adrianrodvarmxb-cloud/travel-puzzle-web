import { describe, it, expect } from "vitest";
import type { Tour } from "@/types";
import { fromCatalogTour, fromHomeTour, fromTripCard } from "./card-sources";
import type { HomeTour } from "@/home/load";
import type { TripCard } from "@/trips/public-load";

// REQ-11118: las fuentes de la tarjeta única dicen «Operado por {operador}» cuando el proveedor no es FREETOUR.
const tour = { id: "t1", title: "Machu Picchu", brief: null, images: [], titleImageURL: null, destination: "Cusco", duration: "8:00", rating: 4.8, reviewsNumber: 10, price: 100, currency: "USD" } as unknown as Tour;

describe("REQ-11118: «Operado por» en /tours, inicio y viajes", () => {
  it("REQ-11118: /tours: proveedor no FREETOUR → «Operado por {operador}» (no la marca que vende)", () => {
    const t = { ...tour, provider: "Travel Puzzle", providerId: "tangol", operator: "Tangol Tours" } as Tour;
    expect(fromCatalogTour(t, { lang: "es" }).provider).toBe("Operado por Tangol Tours");
    expect(fromCatalogTour(t, { lang: "en" }).provider).toBe("Operated by Tangol Tours");
  });
  it("REQ-11118: /tours: FREETOUR igual que antes", () => {
    expect(fromCatalogTour({ ...tour, provider: "Ana", providerId: "freetour", operator: "Ana" } as Tour, { lang: "es" }).provider).toBe("Ana");
  });
  it("REQ-11118: inicio: con la marca operated, «Operado por …»", () => {
    const h = { id: "h", href: "/x", titles: { es: "T" }, cityNames: { es: "Lima" }, image: null, isFree: false, price: 50, currency: "USD", duration: null, rating: null, reviews: 0, provider: "Tangol Tours", operated: true } as unknown as HomeTour;
    expect(fromHomeTour(h, { lang: "es" }).provider).toBe("Operado por Tangol Tours");
  });
  it("REQ-11118: viajes de agencia: «Operado por {agencia}»", () => {
    const tr = { id: "v", path: "/viajes/x", title: "Bus", image: null, cities: ["Londres"], places: null, durationDays: 1, summary: null, formato: null, price: null, provider: "Big Bus" } as unknown as TripCard;
    expect(fromTripCard(tr, "es", "Desde").provider).toBe("Operado por Big Bus");
  });
});
