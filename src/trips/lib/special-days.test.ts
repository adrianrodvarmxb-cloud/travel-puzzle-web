import { describe, expect, it } from "vitest";
import { datedExtrasOn, isSpecialDay, markSpecialDays } from "./special-days";
import type { CalendarViewModel } from "@/tours/lib/calendar-view";

const extras = [
  { name: "Cena de gala", required: true, appliesOn: ["12-24", "12-31"] },
  { name: "Noche extra de verano", price: 50, season: { from: "2027-06-01", to: "2027-08-31" } },
  { name: "Habitación individual", price: 300 },
];
const availability = { weekdays: [], closedDates: [], seasons: [{ name: "Alta", from: "2027-04-01", to: "2027-04-10", supplement: 80 }] };

describe("special-days (puntito en el calendario)", () => {
  it("REQ-11228: el obligatorio con fecha aplica si el viaje cubre ese día (según la duración)", () => {
    expect(datedExtrasOn("2027-12-20", extras, 5).map((x) => x.name)).toEqual(["Cena de gala"]);
    expect(datedExtrasOn("2027-12-20", extras, 3).map((x) => x.name)).toEqual([]);
    expect(datedExtrasOn("2027-12-31", extras, null).map((x) => x.name)).toEqual(["Cena de gala"]);
    expect(datedExtrasOn("2027-07-01", extras, 1).map((x) => x.name)).toEqual(["Noche extra de verano"]);
    expect(datedExtrasOn("2027-12-20", null, 5)).toEqual([]);
  });

  it("REQ-11228: día especial = recargo del día o adicional con fecha; un día normal no", () => {
    const trip = { availability, options: [{ id: "o1" }], extras, durationDays: 8 };
    expect(isSpecialDay("2027-04-05", trip)).toBe(true); // temporada
    expect(isSpecialDay("2027-12-26", trip)).toBe(true); // cubre el 31
    expect(isSpecialDay("2027-03-05", trip)).toBe(false);
  });

  it("REQ-11228: marca solo días ofrecidos y agrega la leyenda; sin días especiales, la vista queda igual", () => {
    const view: CalendarViewModel = {
      months: [{ month: "2027-04", label: "abril 2027", cells: [null, { day: 5, date: "2027-04-05", bookable: true, price: "USD 1" }, { day: 6, date: "2027-04-06", bookable: false, price: null }, { day: 7, date: "2027-04-07", bookable: true, price: "USD 1" }] }],
      weekdays: [], currency: "USD", start: 0, copy: { title: "", note: "", closed: "", prev: "", next: "", quote: "" },
    };
    const marked = markSpecialDays(view, (d) => d !== "2027-04-07", "es");
    expect(marked.months[0].cells.map((c) => c?.special ?? null)).toEqual([null, true, null, null]);
    expect(marked.copy.special).toContain("al elegirla ves el detalle");
    expect(markSpecialDays(view, () => false, "es")).toBe(view);
  });
});
