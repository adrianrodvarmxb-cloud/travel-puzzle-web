import { describe, expect, it } from "vitest";
import type { TangolRates } from "@/tangol/lib/schemas";
import { tangolPeopleQuote } from "@/booking/lib/tangol-steps";
import { precioTangol } from "./precio-tangol";

const now = new Date("2026-11-28T15:00:00Z");
const op = (code: string, description: string, startTime: string) => ({ code, description, startTime, minRate: null, hoursBooking: 24, hoursCancelation: 48, operationDaysRaw: null });
const tarifa = (option: string, paxFrom: number, paxTo: number, rackAdult: number) => ({ option, currency: "USD", paxFrom, paxTo, rackAdult, rackChild: null, rackInfant: null, validFrom: "2026-12-01", validTo: "2027-03-31" });
/** Forma del Walking Tour (839): 1 persona paga más que cada una de un grupo. */
const walking: TangolRates = { tourId: 839, currency: "USD", discarded: 0, blackouts: [], options: [op("A", "Regular", "09:30")], rates: [tarifa("A", 1, 1, 150), tarifa("A", 2, 10, 80)] };
const dos: TangolRates = { ...walking, options: [op("A", "Salida de mañana", "09:30"), op("B", "Salida de tarde", "15:00")], rates: [tarifa("A", 1, 10, 120), tarifa("B", 1, 10, 100)] };
const p = { date: "2026-12-02", adults: 1, children: 0 };

describe("REQ-12391: el carrito suma lo mismo que cobra la página de reserva del tour", () => {
  it("REQ-12391: 1 persona paga su tarifa de 1, no la más baja; 2 y 1 menor, la de 3", () => {
    for (const [adults, children, total] of [[1, 0, 150], [2, 0, 160], [2, 1, 240]]) {
      expect(precioTangol(walking, { ...p, adults, children }, now)).toEqual({ ok: true, amount: total, currency: "USD", detalle: "" });
      expect(tangolPeopleQuote(walking, { date: p.date, option: "A", adults: adults + children, children: 0, infants: 0 }).total).toBe(total);
    }
  });
  it("REQ-12391: un tour por grupo se suma una sola vez y sobre el cupo queda por cotizar", () => {
    const grupo = { ...walking, tourId: 1851, rates: [tarifa("A", 1, 10, 300)] }; // cupo 3
    expect(precioTangol(grupo, { ...p, adults: 3 }, now)).toMatchObject({ amount: 300 });
    expect(precioTangol(grupo, { ...p, adults: 4 }, now)).toMatchObject({ ok: true, amount: null });
  });
  it("REQ-12391: con varias salidas va la más barata y la línea dice cuál; la elegida manda", () => {
    expect(precioTangol(dos, p, now)).toMatchObject({ amount: 100, detalle: " · Salida de tarde 15:00" });
    expect(precioTangol(dos, { ...p, optionId: "A" }, now)).toMatchObject({ amount: 120, detalle: " · Salida de mañana 09:30" });
    expect(precioTangol(dos, { ...p, optionId: "Z" }, now)).toEqual({ ok: false, motivo: "cambio" });
  });
  it("REQ-12391: sin respuesta de Tangol o sin tarifa para ese grupo, por cotizar; día sin salida, fecha", () => {
    expect(precioTangol(null, p, now)).toMatchObject({ ok: true, amount: null });
    expect(precioTangol(walking, { ...p, adults: 11 }, now)).toMatchObject({ ok: true, amount: null });
    expect(precioTangol(walking, { ...p, date: "2027-05-01" }, now)).toEqual({ ok: false, motivo: "fecha" });
  });
});
