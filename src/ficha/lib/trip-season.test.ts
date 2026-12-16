// REQ-10598: temporada de los viajes de agencia desde su calendario, solo si es de temporada (opción B del PO, 16-12-2026).
import { describe, expect, it } from "vitest";
import { seasonalOnlyLabel, tripOperatingMonths, tripSeason } from "./trip-season";

const TODOS = [0, 1, 2, 3, 4, 5, 6];
const cerradas = (from: string, to: string): string[] => {
  const out: string[] = [];
  for (let d = new Date(`${from}T12:00:00Z`); d.toISOString().slice(0, 10) <= to; d.setUTCDate(d.getUTCDate() + 1)) out.push(d.toISOString().slice(0, 10));
  return out;
};

describe("REQ-10598: meses de operación de un viaje de agencia", () => {
  it("REQ-10598: todos los días sin vigencia (Big Bus, Inca World…) → 12 meses y la fila no sale", () => {
    const av = { weekdays: TODOS, closedDates: [], seasons: [] };
    expect(tripOperatingMonths(av, "2026-12-16")).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(tripSeason(av, "2026-12-16", "es")).toBeNull();
  });

  it("REQ-10598: Extime Giverny real (cerrado del 6 nov al 31 mar) → «De abril a noviembre»", () => {
    const av = { weekdays: TODOS, closedDates: cerradas("2026-11-06", "2027-03-31"), seasons: [] };
    expect(tripOperatingMonths(av, "2026-12-16")).toEqual([4, 5, 6, 7, 8, 9, 10, 11]);
    expect(tripSeason(av, "2026-12-16", "es")).toBe("De abril a noviembre");
    expect(tripSeason(av, "2026-12-16", "en")).toBe("April to November");
  });

  it("REQ-10598: Extime bicicleta real (cerrado de abril a octubre) → temporada que cruza el año", () => {
    const av = { weekdays: TODOS, closedDates: cerradas("2027-04-01", "2027-10-31"), seasons: [] };
    expect(tripSeason(av, "2026-12-16", "es")).toBe("De noviembre a marzo");
  });

  it("REQ-10598: Fantástica China con vigencia corta (22 mar–13 sep 2027) usa su vigencia, no hoy", () => {
    const av = JSON.stringify({ weekdays: [1], closedDates: [], seasons: [], validFrom: "2027-03-22", validTo: "2027-09-13" });
    expect(tripOperatingMonths(av, "2026-12-16")).toEqual([3, 4, 5, 6, 7, 8, 9]);
    expect(tripSeason(av, "2026-12-16", "es")).toBe("De marzo a septiembre");
  });

  it("REQ-10598: tarifario de un año que ya empezó (Exotic abr 2027–mar 2028) → todo el año, sin fila", () => {
    const av = { weekdays: [4, 6], closedDates: [], seasons: [], validFrom: "2027-04-01", validTo: "2028-03-30" };
    expect(tripSeason(av, "2026-12-16", "es")).toBeNull();
  });

  it("REQ-10598: feriados sueltos (Turismo Asiático) no quitan meses", () => {
    const av = { weekdays: TODOS, closedDates: ["2027-01-01", "2027-05-01", "2027-12-25"], seasons: [] };
    expect(tripSeason(av, "2026-12-16", "es")).toBeNull();
  });

  it("REQ-10598: sin hoy, sin disponibilidad o con datos rotos → null (nada inventado)", () => {
    expect(tripSeason({ weekdays: TODOS, closedDates: [], seasons: [] }, null, "es")).toBeNull();
    expect(tripSeason(null, "2026-12-16", "es")).toBeNull();
    expect(tripSeason("{roto", "2026-12-16", "es")).toBeNull();
    expect(tripOperatingMonths({ weekdays: TODOS, closedDates: [], seasons: [], validFrom: "2027-01-01", validTo: "2026-01-01" }, "2026-12-16")).toEqual([]);
  });
});

describe("REQ-10598: la fila solo sale si es de temporada (opción B)", () => {
  it("REQ-10598: 12 meses o ninguno → null; unos meses → su texto en el idioma", () => {
    expect(seasonalOnlyLabel([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], "es")).toBeNull();
    expect(seasonalOnlyLabel([], "es")).toBeNull();
    expect(seasonalOnlyLabel(null, "es")).toBeNull();
    expect(seasonalOnlyLabel([11, 12, 1, 2, 3], "es")).toBe("De noviembre a marzo");
    expect(seasonalOnlyLabel([5, 6, 7, 8, 9, 10], "fr")).toBe("De mai à octobre");
  });
});
