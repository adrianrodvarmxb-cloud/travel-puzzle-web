// REQ-11405 REQ-11406: reseñas propias de viajes. npx vitest run src/reviews/lib/trip-review.test.ts
import { describe, expect, it } from "vitest";
import { canReviewTrip, toVerifiedReviews, tripReviewPayload, tripReviewUrl, TRIP_REF_PATTERN } from "./trip-review";

const now = new Date("2026-12-13T18:00:00Z");

describe("REQ-11405: quién puede reseñar un viaje", () => {
  it("REQ-11405: solo una solicitud pagada o confirmada que ya llegó a su último día (el correo sale al terminar)", () => {
    expect(canReviewTrip({ status: "paid", date: "2026-12-10", endDate: null }, now)).toBe(true);
    expect(canReviewTrip({ status: "confirmed", date: "2026-12-08", endDate: "2026-12-12" }, now)).toBe(true);
    expect(canReviewTrip({ status: "paid", date: "2026-12-10", endDate: "2026-12-14" }, now)).toBe(false); // sigue de viaje
    expect(canReviewTrip({ status: "paid", date: "2026-12-13", endDate: null }, now)).toBe(true); // tour de hoy: el correo sale al terminar
    expect(canReviewTrip({ status: "paid", date: "2026-12-14", endDate: null }, now)).toBe(false); // todavía no
  });
  it("REQ-11405: una cotización, una tarjeta retenida o una cerrada nunca reseñan (nada sin reserva pagada)", () => {
    for (const status of ["new", "contacted", "quoted", "held", "closed", "canceled"]) {
      expect(canReviewTrip({ status, date: "2026-11-01", endDate: null }, now)).toBe(false);
    }
  });
  it("REQ-11405: sin fecha válida no se puede reseñar", () => {
    expect(canReviewTrip({ status: "paid", date: "", endDate: null }, now)).toBe(false);
    expect(canReviewTrip({ status: "paid", date: "2026-13-40", endDate: null }, now)).toBe(false);
  });
  it("REQ-11405: el folio de una solicitud se reconoce y la firma es por folio", () => {
    expect(TRIP_REF_PATTERN.test("SOL-20261201-AB12")).toBe(true);
    expect(TRIP_REF_PATTERN.test("22-20261109145300-187")).toBe(false);
    expect(tripReviewPayload("SOL-20261201-AB12")).toBe("viaje:SOL-20261201-AB12");
  });
  it("REQ-11405: el enlace del correo lleva folio, vencimiento, firma y las estrellas tocadas", () => {
    expect(tripReviewUrl("https://travelpuzzle.com.mx/", "SOL-20261201-AB12", 123, "f1rm+a", 5)).toBe(
      "https://travelpuzzle.com.mx/resenas/viaje?ref=SOL-20261201-AB12&exp=123&sig=f1rm%2Ba&rate=5",
    );
    expect(tripReviewUrl("https://travelpuzzle.com.mx", "SOL-20261201-AB12", 123, "x")).toBe(
      "https://travelpuzzle.com.mx/resenas/viaje?ref=SOL-20261201-AB12&exp=123&sig=x",
    );
  });
});

describe("REQ-11406: reseñas que llegan a la ficha del viaje", () => {
  const row = (o: Partial<{ id: string; status: string; consent: boolean; rate: number; content: string; displayName: string; createdAt: Date }>) => ({
    id: "r1", status: "published", consent: true, rate: 5, content: "Increíble", displayName: "Ana G.", createdAt: new Date("2026-12-01T10:00:00Z"), ...o,
  });
  it("REQ-11406: solo publicadas y con permiso; todas propias (verified) y las más recientes primero", () => {
    const out = toVerifiedReviews([
      row({ id: "a", createdAt: new Date("2026-11-01T00:00:00Z") }),
      row({ id: "b", status: "pending" }),
      row({ id: "c", status: "hidden" }),
      row({ id: "d", consent: false }),
      row({ id: "e", createdAt: new Date("2026-12-05T00:00:00Z") }),
    ]);
    expect(out.map((r) => r.id)).toEqual(["e", "a"]);
    expect(out[0]).toEqual({ id: "e", verified: true, reviewerName: "Ana G.", title: null, content: "Increíble", rate: 5, addedAt: "2026-12-05T00:00:00.000Z" });
  });
  it("REQ-11406: sin reseñas reales, lista vacía (nada inventado) y respeta el tope", () => {
    expect(toVerifiedReviews([])).toEqual([]);
    expect(toVerifiedReviews(Array.from({ length: 40 }, (_, i) => row({ id: `r${i}` })), 30)).toHaveLength(30);
  });
});
