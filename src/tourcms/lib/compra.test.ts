import { describe, it, expect } from "vitest";
import { compraExtimeSchema, revisarCompra, tarifasDeShowTour, totalCompra } from "./compra";
import { parseTourcmsXml } from "./xml";
import { SHOW_TOUR_DOC } from "./fixtures";

const base = {
  tripId: "ext-vam", date: "2027-05-01", firstName: "Ana", lastName: "Ruiz", email: "ana@example.com", phone: "5512345678", consent: true,
};
const tarifas = tarifasDeShowTour(parseTourcmsXml(SHOW_TOUR_DOC));

describe("compra directa de Extime (TourCMS)", () => {
  it("REQ-11174: lee las tarifas de Show Tour y descarta las que no traen rate_id", () => {
    expect(tarifas).toEqual([
      { rateId: "r1", etiqueta: "People", agecat: "a", minimo: 1, maximo: 10, desde: 50 },
      { rateId: "r2", etiqueta: "Child", agecat: "c", minimo: 1, maximo: 10, desde: 50 },
    ]);
    expect(tarifasDeShowTour(parseTourcmsXml("<response><error>OK</error><tour></tour></response>"))).toEqual([]);
  });

  it("REQ-11174: el esquema exige ficha de Extime, aviso de privacidad y personas válidas", () => {
    expect(compraExtimeSchema.safeParse({ ...base, tarifas: [{ rateId: "r1", quantity: 2 }] }).success).toBe(true);
    expect(compraExtimeSchema.safeParse({ ...base, tripId: "bbt-lon", tarifas: [{ rateId: "r1", quantity: 2 }] }).success).toBe(false);
    expect(compraExtimeSchema.safeParse({ ...base, consent: false, tarifas: [{ rateId: "r1", quantity: 2 }] }).success).toBe(false);
    expect(compraExtimeSchema.safeParse({ ...base, tarifas: [{ rateId: "r1&x=1", quantity: 2 }] }).success).toBe(false);
  });

  it("REQ-11174: revisa tarifas contra Show Tour y cuenta adultos y niños", () => {
    const i = compraExtimeSchema.parse({ ...base, tarifas: [{ rateId: "r1", quantity: 2 }, { rateId: "r2", quantity: 1 }] });
    expect(revisarCompra(i, tarifas, "2027-04-01")).toEqual({ ok: true, porTarifa: { r1: 2, r2: 1 }, pax: { adults: 2, children: 1, infants: 0 } });
    expect(revisarCompra(i, tarifas, "2027-06-01")).toEqual({ ok: false, code: "past_date" });
    const malas = [
      [{ rateId: "r9", quantity: 1 }],
      [{ rateId: "r1", quantity: 1 }, { rateId: "r1", quantity: 1 }],
      [{ rateId: "r1", quantity: 11 }],
    ];
    for (const t of malas) expect(revisarCompra(compraExtimeSchema.parse({ ...base, tarifas: t }), tarifas, "2027-04-01")).toEqual({ ok: false, code: "bad_units" });
  });

  it("REQ-11174: total solo en moneda cobrable y con precio", () => {
    const c = { componentKey: "K", startDate: "2027-05-01", startTime: "08:00", totalPrice: 198, currency: "EUR", note: "", pickups: [] };
    expect(totalCompra(c)).toEqual({ ok: true, amount: 198, currency: "EUR" });
    expect(totalCompra({ ...c, currency: "GBP" })).toEqual({ ok: false, code: "unsupported_currency" });
    expect(totalCompra({ ...c, totalPrice: 0 })).toEqual({ ok: false, code: "no_price" });
  });
});
