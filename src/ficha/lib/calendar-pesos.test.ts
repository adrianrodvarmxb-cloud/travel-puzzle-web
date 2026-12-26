import { describe, expect, it } from "vitest";
import { calendarViewFinal } from "./calendar-pesos";
import { finalMXN, type FxRates } from "@/trips/lib/money";
import type { ProviderCalendar } from "@/tours/lib/provider-availability";

const fx = { USD: 18, EUR: 21 } as unknown as FxRates;
const cal = (currency: string): ProviderCalendar => ({
  currency, start: "2027-04-01",
  months: [{ month: "2027-04", days: [{ date: "2027-04-05", bookable: true, from: 84, currency }, { date: "2027-04-06", bookable: false, from: null, currency }] }],
} as unknown as ProviderCalendar);

const dia = (v: ReturnType<typeof calendarViewFinal>) => v.months[0].cells.find((x) => x?.date === "2027-04-05")!;

describe("calendarViewFinal", () => {
  it("REQ-11458: el precio del día sale en pesos finales (misma fórmula del cobro) y la moneda del proveedor chica abajo", () => {
    const v = calendarViewFinal(cal("EUR"), fx, "es");
    const mxn = finalMXN(84, "EUR", fx)!;
    expect(dia(v).price).toBe(`$${String(mxn).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`);
    expect(dia(v).sub).toBe("€84");
    expect(v.currency).toBe("MXN");
    expect(v.copy.note).toBe("Precio por adulto de cada fecha, en pesos finales. La fecha se confirma al apartar.");
  });
  it("REQ-11458: en USD el precio del proveedor lleva «US$» para no confundirse con los pesos", () => {
    expect(dia(calendarViewFinal(cal("USD"), fx, "en")).sub).toBe("US$84");
  });
  it("REQ-11458: sin tipo de cambio queda como hoy (moneda del proveedor, sin inventar pesos)", () => {
    const c = dia(calendarViewFinal(cal("EUR"), null, "es"));
    expect(c.price).toBe("EUR 84");
    expect(c.sub).toBeUndefined();
  });
  it("REQ-12351: si las opciones cuestan distinto, la nota dice que es el precio más bajo", () => {
    expect(calendarViewFinal(cal("USD"), fx, "es", true).copy.note).toMatch(/^Precio más bajo por adulto de cada fecha/);
  });
});
