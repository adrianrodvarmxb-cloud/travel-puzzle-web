import { describe, expect, it } from "vitest";
import { childRange, hasChildRule, minorUnits } from "./minors";
import { estimate, estimateFor } from "./request";

const av = { weekdays: [], slots: [], closedDates: [], seasons: [{ name: "Verano", from: "2027-07-01", to: "2027-08-31", supplement: 100 }] };

describe("REQ-11166: menores según la regla de cada proveedor", () => {
  it("REQ-11166: con tarifa de niño del proveedor se usan su precio y su rango de edad", () => {
    const o = { child: 600, infant: 0, childAgeMin: 4, childAgeMax: 12 };
    expect(hasChildRule(o)).toBe(true);
    expect(childRange(o)).toEqual({ childFrom: 4, childTo: 12 });
    expect(minorUnits(o, 1000)).toEqual({ child: 600, infant: 0 });
    expect(estimate({ adult: 1000, ...o }, { adults: 2, children: 1, infants: 1 }, "2027-03-05", [])).toBe(2600);
  });
  it("REQ-11166: sin tarifa de niño no hay regla: el menor paga como adulto (con temporada) y no se dice edad", () => {
    const o = { adult: 1000, child: null, infant: null, childAgeMin: 3, childAgeMax: 11 };
    expect(hasChildRule(o)).toBe(false);
    expect(childRange(o)).toBeNull();
    expect(estimate(o, { adults: 1, children: 1, infants: 1 }, "2027-03-05", [])).toBe(3000);
    expect(estimate(o, { adults: 1, children: 1, infants: 0 }, "2027-07-10", av.seasons)).toBe(2200);
    expect(estimateFor({ id: "a", ...o }, { adults: 1, children: 2, infants: 0 }, "2027-03-05", av)).toBe(3000);
  });
  it("REQ-11166: tarifa de niño sin tarifa de infante: el infante paga como adulto", () => {
    expect(minorUnits({ child: 500, infant: null }, 900)).toEqual({ child: 500, infant: 900 });
  });
  it("REQ-11166: sin precio de adulto sigue sin estimarse", () => {
    expect(estimate({ adult: null, child: 500, infant: 0 }, { adults: 1, children: 1, infants: 0 }, "2027-03-05", [])).toBeNull();
  });
});
