import { describe, expect, it } from "vitest";
import { parseTourRates } from "./schemas";

const raw = (TourId: number, RackRateAdu: number, Currency = "USD") => ({
    TourId,
    Currency,
    ListTourOption: [],
    ListBlackDate: [],
    ListTourRate: [{ TourOption: "1", Currency, PaxFrom: 1, PaxTo: 3, RackRateAdu, RackRateChd: 0, RackRateInf: 0, ValidFrom: "2026-01-01", ValidTo: "2027-12-31" }],
});
const adulto = (r: unknown) => parseTourRates(r).rates[0].rackAdult;

describe("REQ-12342: precio de venta propio (contrato Tangol, cl. 3.3)", () => {
    it("REQ-12342: Mendoza se vende en 31 USD y Perito Moreno ida y vuelta en 269", () => {
        expect(adulto(raw(2177, 29))).toBe(31);
        expect(adulto(raw(2178, 23))).toBe(31);
        expect(adulto(raw(47997, 191))).toBe(269);
    });
    it("REQ-12342: nunca se vende por debajo de la tarifa de Tangol, no cambia otros tours ni otras monedas", () => {
        expect(adulto(raw(2177, 45))).toBe(45);
        expect(adulto(raw(42, 72))).toBe(72);
        expect(adulto(raw(2177, 29000, "ARS"))).toBe(29000);
    });
});
