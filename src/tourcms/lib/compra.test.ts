import { describe, it, expect } from "vitest";
import { compraExtimeSchema, revisarCompra, tarifasDeShowTour, totalCompra } from "./compra";
import { parseTourcmsXml } from "./xml";
import { SHOW_TOUR_107_NEW_BOOKING } from "./fixtures";

const base = {
  tripId: "ext-vam", date: "2027-05-01", firstName: "Ana", lastName: "Ruiz", email: "ana@example.com", phone: "5512345678", consent: true,
};
const tarifas = tarifasDeShowTour({ error: "OK", tour: { tour_id: "107", new_booking: SHOW_TOUR_107_NEW_BOOKING } });

describe("compra directa de Extime (TourCMS)", () => {
  it("REQ-11174: lee las tarifas reales de Show Tour (canal 3930) y descarta las que no traen rate_id", () => {
    expect(tarifas).toEqual([
      { rateId: "r1", etiqueta: "Adult", agecat: "a", minimo: 1, maximo: 30, desde: 18 },
      { rateId: "r2", etiqueta: "Children", agecat: "c", minimo: 1, maximo: 30, desde: 14 },
      { rateId: "r3", etiqueta: "Infant", agecat: "i", minimo: 1, maximo: 30, desde: 0 },
      { rateId: "r4", etiqueta: "Senior", agecat: "s", minimo: 1, maximo: 30, desde: 12 },
    ]);
    expect(tarifasDeShowTour(parseTourcmsXml("<response><error>OK</error><tour><new_booking><people_selection><rate><label_1>X</label_1><rate_id></rate_id></rate></people_selection></new_booking></tour></response>"))).toEqual([]);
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
    const con = compraExtimeSchema.parse({ ...base, tarifas: [{ rateId: "r4", quantity: 1 }, { rateId: "r3", quantity: 1 }] });
    expect(revisarCompra(con, tarifas, "2027-04-01")).toMatchObject({ ok: true, pax: { adults: 1, children: 0, infants: 1 } });
    expect(revisarCompra(i, tarifas, "2027-06-01")).toEqual({ ok: false, code: "past_date" });
    const malas = [
      [{ rateId: "r9", quantity: 1 }],
      [{ rateId: "r1", quantity: 1 }, { rateId: "r1", quantity: 1 }],
      [{ rateId: "r1", quantity: 15 }, { rateId: "r2", quantity: 6 }],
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
