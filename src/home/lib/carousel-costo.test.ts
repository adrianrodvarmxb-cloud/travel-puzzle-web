import { describe, expect, it } from "vitest";
import { carouselOrder } from "./carousel-pages";
import type { RankCandidate } from "./carousels";
import type { Prior } from "./review-score";

const prior: Prior = { m: 50, C: 4.6 };
type C = RankCandidate & { title: string };
const c = (key: string, o: Partial<C> = {}): C => ({
  key, title: key, city: key, country: "P", format: "pieza-libre", rating: 4.9, reviews: 500, hasReviewSystem: true, dayTrip: false, ...o,
});

describe("REQ-11218: carruseles del inicio con lo con costo primero y los free tours después", () => {
  it("REQ-11218: «Los más elegidos»: Tangol con costo antes que FREETOUR con costo, y este antes que los free tours, aunque tengan más reseñas", () => {
    const tours = [c("free1", { reviews: 9000 }), c("ftpago", { providerId: "freetour", format: "tour", reviews: 3000 }), c("tangol", { providerId: "tangol", format: "tour", rating: null, reviews: 0 }), c("free2", { reviews: 800 })];
    const { elegidos } = carouselOrder({ tours, dayTours: [], trips: [], prior });
    expect(elegidos.map((x) => x.key)).toEqual(["tangol", "ftpago", "free1", "free2"]);
  });
  it("REQ-11218: «Excursiones de un día»: los viajes y las excursiones con costo antes que las gratis", () => {
    const dayTours = [c("freeDia", { dayTrip: true, format: "pieza-libre", reviews: 5000 }), c("tDia", { providerId: "tangol", dayTrip: true, format: "excursion-dia", rating: null, reviews: 0 })];
    const trips = [c("viaje", { providerId: "propios", dayTrip: true, format: "excursion-dia", hasReviewSystem: false, rating: null, reviews: 0 })];
    const { excursiones } = carouselOrder({ tours: [], dayTours, trips, prior });
    expect(excursiones.map((x) => x.key).slice(-1)).toEqual(["freeDia"]);
    expect(excursiones.map((x) => x.key).sort()).toEqual(["freeDia", "tDia", "viaje"]);
  });
});
