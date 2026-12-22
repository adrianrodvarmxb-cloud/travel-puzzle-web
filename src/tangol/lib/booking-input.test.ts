import { describe, it, expect } from "vitest";
import { ahoraBuenosAires, conFormatoTangol, tangolBookingInput, tangolBookingUuid, type TangolRequestForBooking } from "./booking-input";
import { makeBookingPayload, type MakeBookingInput } from "./booking";
import { travellersMachineLine } from "@/booking/lib/tangol-travellers";

const travellers = [
  { kind: "adult" as const, firstName: "Ana María", lastName: "Pérez López", age: null },
  { kind: "child" as const, firstName: "Leo", lastName: "Pérez", age: 7 },
  { kind: "infant" as const, firstName: "Mía", lastName: "Pérez", age: 1 },
];
const row = (o: Partial<TangolRequestForBooking> = {}): TangolRequestForBooking => ({
  ref: "TP-1001", kind: "reserva", date: "2027-01-15", optionId: "68", optionName: "Regular",
  adults: 1, children: 1, infants: 1, email: "ana@example.com", phone: "+52 55 0000 0000",
  hotel: "Hotel Centro", comments: "Llegamos temprano", language: "es",
  notes: `Reserva de Tangol por API (tour 1234, opción 68). Viajeros: …\n${travellersMachineLine(travellers)}`,
  ...o,
});

describe("REQ-10566: datos de MakeBooking desde la solicitud de Tangol (PR 4c-ii)", () => {
  it("REQ-10566: arma la reserva con nombre y apellido por separado, ref como llave y moneda USD", () => {
    const i = tangolBookingInput(row())!;
    expect(i.bookingReference).toBe("TP-1001");
    expect(i.idempotencyKey).toBe("tangol-TP-1001");
    expect(i.currency).toBe("USD");
    expect(i.languageCode).toBe("ESP");
    expect(i.contactEmail).toBe("ana@example.com");
    expect(i.tour).toMatchObject({ tourId: 1234, optionCode: "68", optionName: "Regular", date: "2027-01-15", currency: 1, tourLanguage: 2 });
    expect(i.travellers.map((t) => [t.ageBand, t.firstName, t.lastName])).toEqual([["ADU", "Ana María", "Pérez López"], ["CHD", "Leo", "Pérez"], ["INF", "Mía", "Pérez"]]);
    expect(i.travellers[0].hotel).toBe("Hotel Centro");
    expect(i.comments).toBe("Llegamos temprano");
  });

  it("REQ-10566: nunca pide reserva real por su cuenta (modoTest lo decide la pasarela)", () => {
    expect(tangolBookingInput(row())!.modoTest).toBeUndefined();
  });

  it("REQ-10566: en inglés usa ENG", () => {
    const i = tangolBookingInput(row({ language: "en" }))!;
    expect(i.languageCode).toBe("ENG");
    expect(i.tour.tourLanguage).toBe(3);
  });

  it("REQ-10566: sin línea de viajeros, sin tour en la nota o que no sea reserva → null (se reserva a mano)", () => {
    expect(tangolBookingInput(row({ notes: "Reserva de Tangol por API (tour 1234, opción 68). Viajeros: Ana" }))).toBeNull();
    expect(tangolBookingInput(row({ notes: travellersMachineLine(travellers) }))).toBeNull();
    expect(tangolBookingInput(row({ kind: "personalizado" }))).toBeNull();
    expect(tangolBookingInput(row({ optionId: null }))).toBeNull();
    expect(tangolBookingInput(row({ date: "15/01/2027" }))).toBeNull();
  });

  it("REQ-10566: si los viajeros no cuadran con adultos/niños/infantes de la solicitud → null", () => {
    expect(tangolBookingInput(row({ adults: 2 }))).toBeNull();
    expect(tangolBookingInput(row({ infants: 0 }))).toBeNull();
  });

  it("REQ-10566: comentarios largos se recortan a 500", () => {
    expect(tangolBookingInput(row({ comments: "x".repeat(900) }))!.comments!.length).toBe(500);
  });

  it("REQ-10566: la marca única de la reserva en OctoBooking sale de la ref", () => {
    expect(tangolBookingUuid("TP-1001")).toBe("tangol:TP-1001");
  });
});

describe("REQ-11300: formato de MakeBooking que Tangol confirma", () => {
  const base = tangolBookingInput(row({ hotel: "Hotel Albatros" }))!;
  const now = new Date("2026-12-11T22:29:00Z");
  it("REQ-11300: la hora de Buenos Aires lleva -03:00", () => {
    expect(ahoraBuenosAires(now)).toBe("2026-12-11T19:29:00-03:00");
  });
  it("REQ-11300: TourId = id del servicio, opción vacía, Sgl, cotización, hora con huso, hotel y CUENTA", () => {
    const t = conFormatoTangol(base, { serviceId: 275083, startTime: "09:00", now }).tour;
    expect(t).toMatchObject({ tourId: 275083, type: 4, optionIn: "none", paxIn: "sgl", quotationDate: "2026-12-11T19:29:00-03:00", time: "09:00", pickUpLocation: "Hotel Albatros" });
    expect(t.tangolFormat).toEqual({ offset: "-03:00", resellerId: "CUENTA", supplierId: "0", timestamp: "2026-12-11T19:29:00-03:00", externalReference: base.bookingReference });
    expect("optionName" in t).toBe(false);
    const p = makeBookingPayload(conFormatoTangol(base, { serviceId: 275083, startTime: "09:00", now }));
    expect(p.tours[0]).toMatchObject({ type: 4, tourId: "275083", tourDate: `${base.tour.date}T09:00:00-03:00`, tourOption: "", tourOptionCode: "", sgl: 1, dbl: 0, resellerId: "CUENTA", supplierId: "0", externalReference: base.bookingReference });
  });
  it("REQ-11300: sin hora de salida ni hotel, la fecha va sin hora y sin recogida (Tangol confirma igual)", () => {
    const t = conFormatoTangol(tangolBookingInput(row({ hotel: "" }))!, { serviceId: 275083, now }).tour;
    expect(t.time).toBeUndefined();
    expect(t.pickUpLocation).toBeUndefined();
  });
  it("REQ-11300: sin id de servicio no se arma la reserva", () => {
    expect(() => conFormatoTangol(base, { serviceId: 0, now })).toThrow(/id de servicio/);
  });
});

describe("REQ-11320: viajero como el ejemplo de Hernán, lo único que Tangol acepta en real", () => {
  const entrada: MakeBookingInput = {
    idempotencyKey: "k", bookingReference: "TP-2001", languageCode: "ESP", currency: "USD", contactEmail: "cliente@correo.mx", contactPhone: "+525512345678",
    travellers: [
      { ageBand: "ADU", firstName: "Ana", lastName: "Pérez", hotel: "Hotel Centro" },
      { ageBand: "CHD", firstName: "Luis", lastName: "Pérez" },
    ],
    tour: { tourId: 48042, optionCode: "59269", date: "2026-12-17", currency: 1, tourLanguage: 2 },
  };
  const salida = conFormatoTangol(entrada, { serviceId: 456420, startTime: "15:30", now: new Date("2026-12-12T05:00:00Z") });
  it("REQ-11320: cada viajero lleva nacimiento por banda, fechas del documento, correo y teléfono del contacto y hotel", () => {
    expect(salida.travellers[0]).toEqual({ ageBand: "ADU", firstName: "Ana", lastName: "Pérez", hotel: "Hotel Centro", birthDate: "1990-01-01T00:00:00", docIssuedDate: "2020-01-01T00:00:00", docExpirationDate: "2030-01-01T00:00:00", email: "cliente@correo.mx", phone: "+525512345678" });
    expect(salida.travellers[1]).toMatchObject({ ageBand: "CHD", birthDate: "2018-01-01T00:00:00", hotel: "Hotel Centro" });
  });
  it("REQ-11320: documento, género y nacionalidad NO se mandan (Tangol real los rechaza con cualquier valor)", () => {
    const con = conFormatoTangol({ ...entrada, travellers: [{ ageBand: "ADU", firstName: "A", lastName: "B", docType: "0", docNumber: "X1", gender: "M", nationality: "MX" }] }, { serviceId: 456420, startTime: null, now: new Date() });
    for (const k of ["docType", "docNumber", "gender", "nationality"]) expect(con.travellers[0]).not.toHaveProperty(k);
    expect(con.travellers[0].hotel).toBe("TravelerHotel");
  });
  it("REQ-11320: si el viajero ya trae nacimiento o documento con fechas, se respetan", () => {
    const con = conFormatoTangol({ ...entrada, travellers: [{ ageBand: "ADU", firstName: "A", lastName: "B", birthDate: "1980-02-02T00:00:00", email: "a@b.mx" }] }, { serviceId: 456420, startTime: null, now: new Date() });
    expect(con.travellers[0]).toMatchObject({ birthDate: "1980-02-02T00:00:00", email: "a@b.mx" });
  });
});

describe("REQ-11769: la fecha de nacimiento real llega a MakeBooking", () => {
  it("REQ-11769: con fecha en la solicitud va esa, no la de referencia", () => {
    const notes = `Reserva de Tangol por API (tour 1234, opción 68). Viajeros: …\n${travellersMachineLine([{ ...travellers[0], birthDate: "1988-03-04" }, travellers[1], travellers[2]])}`;
    const i = tangolBookingInput(row({ notes }))!;
    expect(i.travellers[0].birthDate).toBe("1988-03-04T00:00:00");
    const real = conFormatoTangol(i, { serviceId: 9, startTime: null, now: new Date("2026-12-22T12:00:00Z") });
    expect(real.travellers[0].birthDate).toBe("1988-03-04T00:00:00");
    expect(real.travellers[1].birthDate).toBe("2018-01-01T00:00:00");
  });
});
