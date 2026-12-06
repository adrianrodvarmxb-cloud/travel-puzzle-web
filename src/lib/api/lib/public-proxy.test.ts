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

describe("REQ-11091: el proxy de FREETOUR filtra también los objetos anidados", () => {
  const raw = { data: { id: 1, updatedAt: "x",
    title: { es: "T", en: "T", internalNote: "n" }, brief: { es: "b" }, description: { es: "d" },
    providerTitle: "P", providerPhone: "+52 55 0000 0000", URL: "u", URLs: { es: "https://f/es", net: "x" },
    price: { value: 10, currency: "EUR", net: 7, commission: 3 }, length: "2:00",
    meetingPoint: { title: "Plaza", coordinates: "1,2", googlePlaceId: "g", contactPhone: "x" }, cityId: 2, countryId: 3,
    includes: ["Guía"], POIs: [{ id: 1, title: "Museo", googlePlaceId: "p", supplierCode: "s" }], titleImageURL: null, categoryId: 4,
    images: [{ id: 5, URL: "https://img/1.jpg", uploadedBy: "ops@x" }], videoURL: null, rating: 4.9, reviewsNumber: 10 }, status: 200 };

  it("REQ-11091: solo salen los campos anidados que usa la ficha", () => {
    const d = publicTour(raw).data as Record<string, unknown>;
    expect(d.price).toEqual({ value: 10, currency: "EUR" });
    expect(d.meetingPoint).toEqual({ title: "Plaza", coordinates: "1,2", googlePlaceId: "g" });
    expect(d.title).toEqual({ es: "T", en: "T" });
    expect(d.URLs).toEqual({ es: "https://f/es" });
    expect(d.POIs).toEqual([{ id: 1, title: "Museo", googlePlaceId: "p" }]);
    expect(d.images).toEqual([{ id: 5, URL: "https://img/1.jpg" }]);
    expect(d.includes).toEqual(["Guía"]);
  });

  it("REQ-11091: nunca reenvía el teléfono del proveedor ni netos", () => {
    const json = JSON.stringify(publicTour(raw));
    expect(json).not.toContain("providerPhone");
    expect(json).not.toMatch(/net|commission|uploadedBy|supplierCode|contactPhone|internalNote/);
  });
});
