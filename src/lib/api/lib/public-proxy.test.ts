import { describe, it, expect } from "vitest";
import { publicTourId, publicTour, publicEvents, proxyError } from "./public-proxy";

describe("REQ-11006: proxies de FREETOUR solo con campos públicos", () => {
  it("REQ-11006: solo acepta ids numéricos (nada de rutas ni parámetros hacia la API del proveedor)", () => {
    expect(publicTourId("6782")).toBe("6782");
    expect(publicTourId("6782/events?x=1")).toBeNull();
    expect(publicTourId("../login")).toBeNull();
    expect(publicTourId("")).toBeNull();
  });

  it("REQ-11006: el tour pasa sin campos desconocidos del proveedor", () => {
    const raw = { data: { id: 1, updatedAt: "x", title: { es: "T" }, brief: {}, description: {}, providerTitle: "P", providerPhone: null, URL: "u", URLs: {}, price: { amount: 0 }, length: "2:00", meetingPoint: { lat: 1 }, cityId: 2, countryId: 3, includes: [], POIs: null, titleImageURL: null, categoryId: 4, images: null, videoURL: null, rating: 4.9, reviewsNumber: 10, commission: 0.5, partnerNet: 12 }, status: 200 };
    const out = publicTour(raw) as { data: Record<string, unknown> };
    expect(out.data.title).toEqual({ es: "T" });
    expect(out.data).not.toHaveProperty("commission");
    expect(out.data).not.toHaveProperty("partnerNet");
  });

  it("REQ-11006: los eventos solo llevan id, tourId, idioma y fechas", () => {
    const out = publicEvents({ data: [{ id: 9, tourId: 1, language: "es", date: "2026-12-10 10:00:00", utcDate: "2026-12-10 09:00:00", availableAdultPlaces: 3, internalNote: "x" }], status: 200 });
    expect(out.data).toEqual([{ id: 9, tourId: 1, language: "es", date: "2026-12-10 10:00:00", utcDate: "2026-12-10 09:00:00" }]);
  });

  it("REQ-11006: un registro malo se descarta, no tumba la respuesta", () => {
    const out = publicEvents({ data: [{ id: "x" }, { id: 1, tourId: 1, language: "es", date: "d" }], status: 200 });
    expect(out.data).toHaveLength(1);
  });

  it("REQ-11006: el error no expone el mensaje interno", () => {
    const e = Object.assign(new Error("401 secret token xyz"), { status: 404 });
    const r = proxyError(e);
    expect(r.status).toBe(404);
    expect(JSON.stringify(r.body)).not.toMatch(/secret|token|xyz/);
  });
});
