import { describe, it, expect } from "vitest";
import { buildMakeBooking, classifyMakeBooking, travellersFromNote, tangolLanguageCode, tangolCurrencyCode, type MakeBookingInput } from "./booking-request";
import { travellersNote } from "@/booking/lib/tangol-purchase";

const input: MakeBookingInput = {
  ref: "TP-ABC123",
  tourExternalId: 1234,
  optionCode: "AM-01",
  optionName: "Salida matutina",
  date: "2027-01-15",
  people: { adults: 2, children: 1, infants: 0 },
  travellers: [
    { kind: "adult", firstName: "Ana", lastName: "Pérez", age: null },
    { kind: "adult", firstName: "Luis", lastName: "Pérez", age: null },
    { kind: "child", firstName: "Sofi", lastName: "Pérez", age: 7 },
  ],
  holder: { firstName: "Ana", lastName: "Pérez", email: "ana@example.com", phone: "+52 55 1234 5678" },
  hotel: "Hotel Sol",
  comments: "Alergia al maní",
  language: "es",
  currency: "USD",
  quotedAt: new Date("2026-12-05T15:00:00Z"),
  idempotencyKey: "intento-1",
};

describe("buildMakeBooking (REQ-10561)", () => {
  it("REQ-10561: Adu/Child/Inf coinciden con la lista de viajeros, BookingReference es la ref de la solicitud y la moneda es la de la cotización", () => {
    const p = buildMakeBooking(input);
    expect(p.bookingReference).toBe("TP-ABC123");
    expect(p.currency).toBe("USD");
    expect(p.adults).toBe(2);
    expect(p.children).toBe(1);
    expect(p.infants).toBe(0);
    expect(p.travellers).toHaveLength(3);
    expect(p.travellers).toEqual([
      { ageBand: 0, firstName: "Ana", lastName: "Pérez", hotel: "Hotel Sol", email: "ana@example.com", phone: "+52 55 1234 5678" },
      { ageBand: 0, firstName: "Luis", lastName: "Pérez", hotel: "Hotel Sol" },
      { ageBand: 1, firstName: "Sofi", lastName: "Pérez", hotel: "Hotel Sol" },
    ]);
    expect(p.tours).toEqual([
      { type: 2, tourId: "1234", tourDate: "2027-01-15T00:00:00", quotationDate: "2026-12-05T15:00:00", tourOption: "Salida matutina", tourOptionCode: "AM-01", currency: 1, adults: 2, children: 1, infants: 0, pickUpLocation: "Hotel Sol" },
    ]);
    expect(p.languageCode).toBe("0");
    expect(p.contactEmail).toBe("ana@example.com");
    expect(p.contactPhone).toBe("+52 55 1234 5678");
    expect(p.comments).toBe("Alergia al maní");
    expect(p.idempotencyKey).toBe("intento-1");
    expect(Object.keys(p)).not.toContain("modoTest");
  });

  it("REQ-10561: sin hotel no va recogida ni Hotel; los bebés son AgeBand 2; el idioma del cliente se traduce al código de Tangol", () => {
    const p = buildMakeBooking({ ...input, hotel: "", language: "en", people: { adults: 1, children: 0, infants: 1 }, travellers: [input.travellers[0], { kind: "infant", firstName: "Bebé", lastName: "Pérez", age: null }] });
    expect(p.travellers).toEqual([
      { ageBand: 0, firstName: "Ana", lastName: "Pérez", email: "ana@example.com", phone: "+52 55 1234 5678" },
      { ageBand: 2, firstName: "Bebé", lastName: "Pérez" },
    ]);
    expect(p.tours[0]).not.toHaveProperty("pickUpLocation");
    expect(p.languageCode).toBe("1");
    expect(p.infants).toBe(1);
  });

  it("REQ-10561: si los viajeros no cuadran con las personas, no se arma (nunca se manda una reserva a ciegas)", () => {
    expect(() => buildMakeBooking({ ...input, people: { adults: 3, children: 1, infants: 0 } })).toThrow(/viajeros/);
    expect(() => buildMakeBooking({ ...input, travellers: input.travellers.slice(0, 2) })).toThrow(/viajeros/);
  });

  it("REQ-10561: moneda y idioma a los códigos de Tangol (Enumerables del 16-11)", () => {
    expect(tangolCurrencyCode("USD")).toBe(1);
    expect(tangolCurrencyCode("EUR")).toBe(3);
    expect(tangolCurrencyCode("MXN")).toBeNull();
    expect(() => buildMakeBooking({ ...input, currency: "MXN" })).toThrow(/moneda/);
    expect(tangolLanguageCode("es")).toBe(0);
    expect(tangolLanguageCode("en")).toBe(1);
    expect(tangolLanguageCode("pt")).toBe(2);
    expect(tangolLanguageCode("fr")).toBe(3);
    expect(tangolLanguageCode("de")).toBe(4);
    expect(tangolLanguageCode("it")).toBe(1); // sin italiano en Tangol: inglés
  });
});

describe("classifyMakeBooking (REQ-10561)", () => {
  it("REQ-10561: Status 0 con BookingConfirmation es confirmada (con la referencia y el total público, sin neto)", () => {
    const r = classifyMakeBooking({ RequestStatus: { Status: 0, Error: null }, BookingReference: "TP-ABC123", BookingConfirmation: "TG-999", Currency: "USD", TotalRackAmount: 150.5, ModoTest: true, listTourBookingResponse: [{ TourId: "1234" }] });
    expect(r).toEqual({ kind: "confirmed", confirmation: "TG-999", reference: "TP-ABC123", total: 150.5, currency: "USD", modoTest: true });
  });

  it("REQ-10561: Status 1 con código es rechazada (código y mensaje de Tangol, sin datos del cliente)", () => {
    const r = classifyMakeBooking({ RequestStatus: { Status: 1, Error: { ErrorCode: "NOAVAIL", ErrorMessage: "Sin disponibilidad", ErrorDetails: "ana@example.com pidió 3" } }, BookingReference: "TP-ABC123", ModoTest: true });
    expect(r).toEqual({ kind: "rejected", code: "NOAVAIL", message: "Sin disponibilidad", modoTest: true });
  });

  it("REQ-10561: sin cuerpo, Status 0 sin confirmación, o Status desconocido es dudosa (nunca un segundo MakeBooking)", () => {
    expect(classifyMakeBooking(null)).toEqual({ kind: "doubtful", reason: "sin cuerpo" });
    expect(classifyMakeBooking("")).toEqual({ kind: "doubtful", reason: "sin cuerpo" });
    expect(classifyMakeBooking({ RequestStatus: { Status: 0 }, BookingReference: "TP-ABC123" })).toEqual({ kind: "doubtful", reason: "sin confirmación" });
    expect(classifyMakeBooking({ RequestStatus: { Status: 7 } })).toEqual({ kind: "doubtful", reason: "estado desconocido" });
    expect(classifyMakeBooking({ BookingConfirmation: "TG-1" })).toEqual({ kind: "doubtful", reason: "estado desconocido" });
  });

  it("REQ-10561: una rechazada sin código lleva código «SIN_CODIGO» y el mensaje recortado", () => {
    const r = classifyMakeBooking({ RequestStatus: { Status: 1, Error: { ErrorMessage: "x".repeat(400) } } });
    expect(r.kind).toBe("rejected");
    if (r.kind === "rejected") {
      expect(r.code).toBe("SIN_CODIGO");
      expect(r.message).toHaveLength(200);
    }
  });
});

describe("travellersFromNote (REQ-10561)", () => {
  it("REQ-10561: recupera los viajeros guardados en `notes` por travellersNote (ida y vuelta)", () => {
    const nota = `Reserva de Tangol por API (tour 1234, opción AM-01). ${travellersNote(input.travellers)}`;
    expect(travellersFromNote(nota)).toEqual(input.travellers);
  });

  it("REQ-10561: sin la marca «Viajeros:» devuelve null", () => {
    expect(travellersFromNote("Reserva de Tangol por API (tour 1234).")).toBeNull();
    expect(travellersFromNote(null)).toBeNull();
  });
});
