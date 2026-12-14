// REQ-11008 (lote 01). npx vitest run src/tangol/lib/tour-rows.req11008-l01.test.ts
import { describe, expect, it } from "vitest";
import { infoTourSchema, parseTourRates } from "./schemas";
import { summarizeRates } from "./rates";
import { toTangolTourRow, TANGOL_PROVIDER_ID, type TangolRowDeps } from "./tour-rows";
import { toTourRows } from "@/catalog/lib/tour-rows";

const tour = infoTourSchema.parse({
  TourId: 777, Name: "City Tour Lima", LanguageCode: 1, Currency: 0, MinRate: 30, Duration: "4 Horas",
  UrlHomePic: "https://img.ejemplo.com/p.jpg", TypeCode: "CITY", SubTypeCode: "REG", TourType: 1, UrlTour: "https://x.test/t", ListMonths: ["2027-01"],
  TourDetails: { Description: "Recorrido por el centro.", ShortDescription: "Centro de Lima", ListPictures: [] },
});
const rates = summarizeRates(parseTourRates({
  TourId: 777, Currency: "USD",
  ListTourOption: [{ Code: "REG", Description: "Regular", MinRate: 30, StartTime: "09:00", HoursBooking: 24, HoursCancelation: 24 }],
  ListTourRate: [{ TourOption: "REG", Currency: "USD", PaxFrom: 1, PaxTo: 10, RackRateAdu: 35, RackRateChd: 25, RackRateInf: 0, NetRateAdu: 28, Utilidad: 7, ValidFrom: "2027-01-01T00:00:00", ValidTo: "2027-12-31T00:00:00" }],
  ListBlackDate: [],
}));
const seenAt = new Date("2026-11-12T09:00:00Z");
const deps: TangolRowDeps = {
  place: () => ({ cityId: 9_000_002, countryId: 5 }), rates: () => rates, url: (t) => `/destinos/peru/lima/t-${t.tourId}`,
  categoryId: () => 2, language: "es", seenAt,
};

// REQ-1574
describe("REQ-1574: los tours de Tangol viven en el catálogo principal (tabla Tour), como FREETOUR", () => {
  it("REQ-1574: un tour de Tangol se convierte en fila de Tour con todas las columnas de la fila de FREETOUR, con su proveedor", () => {
    const r = toTangolTourRow(tour, deps);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const freetour = toTourRows({
      id: 1, title: { es: "x", en: "x" }, URLs: { es: "/x", en: "/x" }, providerTitle: "Op", price: { value: 0, currency: "EUR" }, length: "2:00",
      meetingPoint: { title: "Plaza" }, cityId: 1, countryId: 1, categoryId: 1,
    } as never, seenAt).tour;
    for (const k of Object.keys(freetour)) expect(r.tour).toHaveProperty(k);
    expect(r.tour).toMatchObject({ providerId: TANGOL_PROVIDER_ID, externalId: 777, isActive: true, cityId: 9_000_002, categoryId: 2 });
    expect(r.translations[0]).toMatchObject({ language: "es", url: "/destinos/peru/lima/t-777" });
  });
});
