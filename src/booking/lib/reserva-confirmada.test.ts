// REQ-11335: página final de la reserva en línea. npx vitest run src/booking/lib/reserva-confirmada.test.ts
import { describe, expect, it } from "vitest";
import { intentoDeQuery, reservaConfirmadaView, type ReservaEnLineaDatos } from "./reserva-confirmada";

const base: ReservaEnLineaDatos = {
  ref: "SOL-20261212-106D", tripTitle: "Cementerio de la Recoleta Walking Tour", optionName: "RECOLETA WALKING TOUR", date: "2026-12-15", time: "15:30",
  adults: 1, children: 0, infants: 0, firstName: "Adrian",
  booking: { status: "CONFIRMED", supplierReference: "OX2528" }, payment: { status: "paid", amountCentavos: 30800 },
};
const o = { lang: "es", intento: 1, thanksPath: "/viajes/gracias", backHref: "/" };

describe("REQ-11335: página final de la reserva en línea (como los referentes)", () => {
  it("REQ-11335: confirmada y cobrada → «Tu reserva está confirmada» con número del proveedor, tour, fecha, hora, personas, cobrado y folio; nada de «solicitud» ni WhatsApp de seguimiento", () => {
    const v = reservaConfirmadaView(base, o);
    expect(v.kind).toBe("confirmada");
    if (v.kind !== "confirmada") throw new Error();
    expect(v.title).toBe("¡Tu reserva está confirmada!");
    expect(v.lead).toContain("Adrian");
    expect(v.rows).toEqual([
      ["Tour", "Cementerio de la Recoleta Walking Tour"], ["Opción", "RECOLETA WALKING TOUR"], ["Fecha", "martes 15 de diciembre de 2026"], ["Hora de salida", "15:30"],
      ["Personas", "1 adulto"], ["Número de confirmación", "OX2528"], ["Cobrado", "MXN $308"], ["Folio Travel Puzzle", "SOL-20261212-106D"],
    ]);
    expect(JSON.stringify(v)).not.toMatch(/solicitud|Mila|neto|comisi/i);
  });

  it("REQ-11335: todavía sin reserva (webhook en curso) o RESERVING → «Confirmando tu lugar…» que se recarga sola con el intento siguiente", () => {
    const v = reservaConfirmadaView({ ...base, booking: null, payment: { status: "held", amountCentavos: 30800 } }, o);
    expect(v).toMatchObject({ kind: "confirmando", refreshSeconds: 4, nextHref: "/viajes/gracias?folio=SOL-20261212-106D&n=2" });
    expect(reservaConfirmadaView({ ...base, booking: { status: "RESERVING", supplierReference: null } }, { ...o, intento: 7 }).kind).toBe("confirmando");
  });

  it("REQ-11335: pasado el plazo de recargas, o reservada sin cobro (OK del PO pendiente), en revisión o rechazada → «Pago recibido», sin prometer confirmación que no hay", () => {
    expect(reservaConfirmadaView({ ...base, booking: null, payment: { status: "held", amountCentavos: 1 } }, { ...o, intento: 8 }).kind).toBe("pendiente");
    expect(reservaConfirmadaView({ ...base, payment: { status: "held", amountCentavos: 1 } }, o).kind).toBe("pendiente"); // CONFIRMED pero needs_po
    expect(reservaConfirmadaView({ ...base, booking: { status: "PENDING_REVIEW", supplierReference: null } }, o).kind).toBe("pendiente");
    const v = reservaConfirmadaView({ ...base, booking: { status: "REJECTED", supplierReference: null }, payment: { status: "released", amountCentavos: 1 } }, o);
    expect(v.kind).toBe("pendiente");
    expect(JSON.stringify(v)).not.toMatch(/confirmada/i);
  });

  it("REQ-11335: en inglés y en los demás idiomas; personas en plural", () => {
    const en = reservaConfirmadaView({ ...base, adults: 2, children: 1 }, { ...o, lang: "en" });
    if (en.kind !== "confirmada") throw new Error();
    expect(en.title).toBe("Your booking is confirmed!");
    expect(en.rows).toContainEqual(["People", "2 adults, 1 child"]);
    expect(en.rows).toContainEqual(["Date", "Tuesday, December 15, 2026"]);
    expect(reservaConfirmadaView(base, { ...o, lang: "de" }).title).toBe("Ihre Buchung ist bestätigt!");
    expect(reservaConfirmadaView(base, { ...o, lang: "xx" }).title).toBe("¡Tu reserva está confirmada!");
  });

  it("REQ-11335: el intento de la URL se acota (1…99; lo raro vuelve a 1)", () => {
    expect(intentoDeQuery(undefined)).toBe(1);
    expect(intentoDeQuery("3")).toBe(3);
    expect(intentoDeQuery("abc")).toBe(1);
    expect(intentoDeQuery("0")).toBe(1);
  });
});
