// REQ-11406: las reseñas propias de un viaje llegan al bloque 18 de la ficha única. npx vitest run src/reviews/trip-ficha.test.ts
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { reviewsBlockView } from "@/ficha/lib/closing-view";
import { TRIP_PROVIDER } from "@/ficha/adapters/trip";
import { loadTripReviews } from "./trip";

const fila = (id: string, rate: number, content: string, dia: string) => ({ id, status: "published", consent: true, rate, content, displayName: "Ana G.", createdAt: new Date(`${dia}T12:00:00Z`) });

describe("REQ-11406: bloque 18 de la ficha de un viaje", () => {
  it("REQ-11406: con reseñas propias publicadas, el bloque sale con su conteo; sin ninguna, no sale", async () => {
    const d = { listRefsForTrip: async () => ["SOL-20261201-AB12"], listPublishedByRefs: async () => [fila("a", 5, "Todo excelente", "2026-12-10"), fila("b", 4, "Muy bien organizado", "2026-12-01")] };
    const { items, total } = await loadTripReviews("trip1", d);
    const view = reviewsBlockView({ provider: TRIP_PROVIDER, lang: "es" }, items, total);
    expect(view?.heading).toBe("Reseñas");
    expect(view?.totalText).toBe("2 reseñas");
    expect(view?.items.map((r) => r.content)).toEqual(["Todo excelente", "Muy bien organizado"]);
    const vacio = await loadTripReviews("trip1", { listRefsForTrip: async () => [], listPublishedByRefs: async () => [] });
    expect(reviewsBlockView({ provider: TRIP_PROVIDER, lang: "es" }, vacio.items, vacio.total)).toBeNull();
  });
  it("REQ-11406: la ficha de viajes pide las reseñas propias del viaje y ya no manda la lista vacía fija", () => {
    const src = readFileSync("src/components/trips/TripFichaUnica.tsx", "utf8");
    expect(src).toContain("loadTripReviews(trip.id, tripReviewDeps())");
    expect(src).not.toContain("reviews: { items: [], total: 0 }");
  });
});
