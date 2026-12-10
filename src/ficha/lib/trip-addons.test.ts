import { describe, expect, it } from "vitest";
import { tripAddons } from "./trip-addons";

describe("tripAddons (ola 12, REQ-11169): los adicionales de un viaje de agencia llegan a la ficha", () => {
  it("REQ-11169: un extra con precio sale como adicional opcional por persona en la moneda del viaje", () => {
    expect(tripAddons([{ name: "Espectáculo de acrobacia en Beijing", price: 60, perPerson: true }], { currency: "USD" })).toEqual([
      { id: "x0", kind: "optional", name: "Espectáculo de acrobacia en Beijing", price: { amount: 60, currency: "USD", per: "person" }, season: null, note: null },
    ]);
  });

  it("REQ-11169: respeta id, tipo, obligatorio, condición, «a consultar», «desde», temporada y nota; por reserva = por grupo", () => {
    const [a, b, c] = tripAddons(
      [
        { id: "ind", kind: "single-room", name: "Habitación individual", price: 516, perPerson: true, from: true },
        { id: "noct", kind: "date-surcharge", name: "Traslado nocturno", price: 0, perPerson: false, quote: true, required: true, condition: "Vuelos entre 19:00 y 06:00" },
        { id: "inv", kind: "single-room", name: "Individual invierno", price: 776, perPerson: true, season: { from: "2026-11-01", to: "2027-03-31" }, note: "Programa de invierno" },
      ],
      { currency: "EUR" },
    );
    expect(a).toMatchObject({ id: "ind", kind: "single-room", from: true, price: { amount: 516, currency: "EUR", per: "person" } });
    expect(b).toMatchObject({ id: "noct", price: null, quote: true, required: true, condition: "Vuelos entre 19:00 y 06:00" });
    expect(c).toMatchObject({ season: { from: "2026-11-01", to: "2027-03-31" }, note: "Programa de invierno" });
    expect(tripAddons([{ name: "Traslado privado", price: 42, perPerson: false }], { currency: "USD" })[0].price?.per).toBe("group");
  });

  it("REQ-11169: los nombres y condiciones traducidos reemplazan al español por posición; sin traducción, el español", () => {
    const x = [{ name: "Almuerzo", price: 28, perPerson: true, condition: "Día 2" }];
    expect(tripAddons(x, { currency: "USD", texts: [{ name: "Lunch", condition: "Day 2" }] })[0]).toMatchObject({ name: "Lunch", condition: "Day 2" });
    expect(tripAddons(x, { currency: "USD", texts: [] })[0]).toMatchObject({ name: "Almuerzo", condition: "Día 2" });
  });

  it("REQ-11169: lo mal formado se descarta (sin nombre, tipo desconocido cae en opcional, nada que no sea arreglo)", () => {
    expect(tripAddons(null, { currency: "USD" })).toEqual([]);
    expect(tripAddons([{ name: "", price: 10 }, { price: 10 }], { currency: "USD" })).toEqual([]);
    expect(tripAddons([{ name: "X", kind: "rara", price: 10, perPerson: true }], { currency: "USD" })[0].kind).toBe("optional");
  });
});
