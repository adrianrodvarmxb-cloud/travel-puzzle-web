import { describe, it, expect } from "vitest";
import { tangolBookingInput, tangolBookingUuid, type TangolRequestForBooking } from "./booking-input";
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
