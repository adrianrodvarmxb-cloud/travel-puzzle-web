import { describe, expect, it } from "vitest";
import { porGrupo } from "./pricing";
import { estimateFor } from "./request";
import { tripCalendar } from "./trip-calendar";
import { calendarView } from "../../tours/lib/calendar-view";
import { readFileSync } from "node:fs";

const NOTA = "Precio público por grupo privado en EUR. Puede variar por tarifa dinámica del operador; lo confirmamos al cotizar.";
const av = { weekdays: [], closedDates: [], seasons: [] };
const opcion = { id: "o1", adult: 992, child: null, infant: null };

describe("REQ-11962: un precio por grupo no se dice ni se multiplica por persona", () => {
  it("REQ-11962: reconoce los 18 privados de Extime y ninguno de Turismo Asiático (privado por persona)", () => {
    const viajes = (f: string) => (JSON.parse(readFileSync(`imports/${f}.json`, "utf8")) as { trips: { trip: { priceNote: string; options: { mode?: string }[] } }[] }).trips.map((t) => t.trip);
    const extime = viajes("extime-2026-27").filter((t) => t.options.some((o) => o.mode === "private"));
    expect(extime.length).toBeGreaterThan(0);
    expect(extime.every((t) => porGrupo(t.priceNote))).toBe(true);
    expect(viajes("turismoasiatico-2027").some((t) => porGrupo(t.priceNote))).toBe(false);
  });

  it("REQ-11962: el estimado por grupo es el precio una sola vez", () => {
    const pax = { adults: 3, children: 1, infants: 0 };
    expect(estimateFor(opcion, pax, "2027-05-01", av, porGrupo(NOTA))).toBe(992);
    expect(estimateFor(opcion, pax, "2027-05-01", av)).toBe(992 * 4);
  });

  it("REQ-11962: el calendario dice «por grupo»", () => {
    const cal = tripCalendar({ availability: av, options: [opcion], currency: "USD", porGrupo: true }, { today: "2027-04-01", months: 1 })!;
    expect(calendarView(cal, "es").copy.note).toContain("Precio por grupo");
    expect(calendarView(cal, "en").copy.note).toContain("Price per group");
  });
});
