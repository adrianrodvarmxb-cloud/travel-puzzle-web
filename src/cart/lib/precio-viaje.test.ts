import { describe, expect, it } from "vitest";
import { precioViaje, type ViajeConPrecio } from "./precio-viaje";

const op = (id: string, name: string, adult: number) => ({ id, name, mode: "group" as const, adult, child: null, infant: null, childAgeMin: 3, childAgeMax: 11 });
const viaje: ViajeConPrecio = {
  options: [op("reg", "Regular", 1000), op("lujo", "Gran lujo", 1500)],
  availability: { weekdays: [], closedDates: ["2027-05-01"], slots: [], seasons: [{ name: "alta", from: "2027-07-01", to: "2027-07-31", supplement: 200 }] },
  minNoticeHours: 48,
  extras: [
    { id: "acro", name: "Acrobacia", price: 60, perPerson: true },
    { id: "guia", name: "Guía", price: 100, perPerson: false },
    { id: "ind", name: "Individual", price: 516, perPerson: true, from: true },
    { id: "gala", name: "Cena de gala", price: 0, quote: true },
    { id: "nav", name: "Navidad", price: 50, season: { from: "2027-12-20", to: "2027-12-31" } },
    { id: "obl", name: "Recargo", price: 10, required: true },
  ],
  textos: { extras: [{ name: "Acrobatics" }] },
};
const now = new Date("2026-12-22T00:00:00Z");
const p = { date: "2027-03-10", adults: 2, children: 1 };

describe("REQ-11723: precio de un viaje de agencia en el carrito", () => {
  it("REQ-11723: los adicionales con precio exacto suman (por persona y por grupo) y salen en el nombre", () => {
    expect(precioViaje(viaje, { ...p, addonIds: ["guia", "acro", "acro"] }, now)).toEqual({ ok: true, amount: 3 * 1000 + 3 * 60 + 100, detalle: " · Regular + Acrobatics + Guía" });
  });
  it("REQ-11962: con precio por grupo privado el monto no se multiplica por las personas", () => {
    expect(precioViaje({ ...viaje, priceNote: "Precio público por grupo privado en EUR." }, p, now)).toMatchObject({ amount: 1000 });
  });
  it("REQ-11723: usa la opción elegida y el precio de esa fecha (temporada)", () => {
    expect(precioViaje(viaje, { ...p, date: "2027-07-10", optionId: "lujo" }, now)).toEqual({ ok: true, amount: 3 * 1700, detalle: " · Gran lujo" });
  });
  it("REQ-11723: «a consultar» o «desde» dejan la pieza por cotizar: nunca se cobra un monto incierto", () => {
    for (const id of ["ind", "gala"]) expect(precioViaje(viaje, { ...p, addonIds: ["acro", id] }, now)).toMatchObject({ ok: true, amount: null });
  });
  it("REQ-11723: fecha cerrada o sin aviso mínimo, no; adicional u opción que no aplica, «cambió»", () => {
    expect(precioViaje(viaje, { ...p, date: "2027-05-01" }, now)).toEqual({ ok: false, motivo: "fecha" });
    expect(precioViaje(viaje, { ...p, date: "2026-12-22" }, now)).toEqual({ ok: false, motivo: "fecha" });
    for (const x of [{ addonIds: ["nav"] }, { addonIds: ["obl"] }, { addonIds: ["zz"] }, { optionId: "zz" }]) expect(precioViaje(viaje, { ...p, ...x }, now)).toEqual({ ok: false, motivo: "cambio" });
  });
});
