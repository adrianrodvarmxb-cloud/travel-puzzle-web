import { expect, it } from "vitest";
import { calendarView } from "@/tours/lib/calendar-view";
import { calendarViewFinal } from "./calendar-pesos";

it("REQ-11963: con tasa de cambio, un calendario sin precios tampoco promete precio", () => {
  const cal = { currency: "USD", start: "2027-01", months: [{ month: "2027-01", days: [{ date: "2027-01-05", bookable: true, from: null, quote: true }] }] };
  const fx = { rates: { USD: 1, MXN: 18, EUR: 0.9 }, date: "2027-01-01" };
  expect(calendarViewFinal(cal as never, fx as never, "es").copy.note).toBe(calendarView(cal as never, "es").copy.note);
});
