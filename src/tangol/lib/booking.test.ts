import { describe, it, expect } from "vitest";
import { makeBookingPayload, parseMakeBooking, parseCancelBooking, parseBookingDetails, type MakeBookingInput } from "./booking";

// Ola 8, PR 4a. Esquema verificado contra https://tangolapi.tangol.com/swagger/docs/v1 (5-12-2026).
const input: MakeBookingInput = {
  idempotencyKey: "intento-1",
  bookingReference: "TP-1001",
  languageCode: "ESP",
  currency: "USD",
  contactPhone: "+525500000000",
  contactEmail: "ana@example.com",
  travellers: [
    { ageBand: "ADU", firstName: "Ana", lastName: "Prueba" },
    { ageBand: "ADU", firstName: "Luis", lastName: "Prueba" },
    { ageBand: "CHD", firstName: "Sofi", lastName: "Prueba" },
  ],
  tour: { tourId: 1234, optionCode: "68", optionName: "Mañana", date: "2027-01-15", quotationDate: "2026-12-05", currency: 1, tourLanguage: 2, type: 4 },
};

describe("REQ-10561: armar MakeBooking", () => {
  it("REQ-10561: Adu/Child/Inf salen de la lista de viajeros y BookingReference es la ref de la solicitud; ModoTest por omisión", () => {
    const p = makeBookingPayload(input);
    expect(p).toMatchObject({ idempotencyKey: "intento-1", bookingReference: "TP-1001", languageCode: "ESP", currency: "USD", adu: 2, child: 1, inf: 0, modoTest: true });
    expect(p.tours).toEqual([
      { type: 4, tourId: "1234", tourDate: "2027-01-15", quotationDate: "2026-12-05", tourOption: "Mañana", tourOptionCode: "68", currency: 1, sgl: 0, dbl: 2, tpl: 0, cpl: 0, child: 1, inf: 0, tourLanguage: 2 },
    ]);
    expect(p.travellers).toHaveLength(3);
  });

  it("REQ-10561: sin viajero adulto, sin correo de contacto o con fecha mal formada no arma nada", () => {
    expect(() => makeBookingPayload({ ...input, travellers: [{ ageBand: "CHD", firstName: "S", lastName: "P" }] })).toThrow(/adulto/);
    expect(() => makeBookingPayload({ ...input, contactEmail: "no-es-correo" })).toThrow();
    expect(() => makeBookingPayload({ ...input, tour: { ...input.tour, date: "15/01/2027" } })).toThrow();
  });

  it("REQ-10561: modoTest:false solo si se pide explícito (la pasarela además exige TANGOL_BOOKING_LIVE)", () => {
    expect(makeBookingPayload({ ...input, modoTest: false }).modoTest).toBe(false);
  });
});

describe("REQ-10559: respuestas de reserva validadas, sin neto ni comisión", () => {
  const ok = {
    RequestStatus: { Status: 0, Error: null }, BookingReference: "TP-1001", LanguageCode: "ESP", Currency: "USD",
    TotalRackAmount: 222, TotalCommission: 30, TotalNettAmount: 192, BookingConfirmation: "CONF-9", ModoTest: true,
    listTourBookingResponse: [{ TourId: 1234, TourOptionCode: "68", TourName: "Navegación", TourOptionDescription: "Mañana", RackRate: 111, RackAmount: 222, NettRate: 96, NettAmount: 192, Commission: 15, PorcCommission: 13.5, PickUpLocation: "Hotel Centro", PickUpTime: "08:30", TourDate: "2027-01-15T00:00:00", UserPwd: "x" }],
  };

  it("REQ-10559: confirmada con Status 0 y BookingConfirmation; el resultado no trae neto, comisión ni credenciales", () => {
    const r = parseMakeBooking(ok);
    expect(r).toMatchObject({ outcome: "confirmed", bookingReference: "TP-1001", bookingConfirmation: "CONF-9", currency: "USD", totalRackAmount: 222, modoTest: true });
    expect(r.tours[0]).toEqual({ tourId: 1234, optionCode: "68", tourName: "Navegación", optionName: "Mañana", rackRate: 111, rackAmount: 222, pickUpLocation: "Hotel Centro", pickUpTime: "08:30", tourDate: "2027-01-15" });
    expect(JSON.stringify(r)).not.toMatch(/Nett|nett|Commission|commission|192|13\.5|Pwd/);
  });

  it("REQ-10561: Status 1 es rechazada con su error; respuesta rara o sin confirmación es dudosa (se consulta GetBookingDetails)", () => {
    expect(parseMakeBooking({ ...ok, RequestStatus: { Status: 1, Error: { ErrorCode: "E12", ErrorMessage: "Sin cupo" } }, BookingConfirmation: null })).toMatchObject({ outcome: "rejected", error: { code: "E12", message: "Sin cupo" } });
    expect(parseMakeBooking({ ...ok, BookingConfirmation: "" }).outcome).toBe("doubtful");
    expect(parseMakeBooking(null).outcome).toBe("doubtful");
    expect(parseMakeBooking({ RequestStatus: { Status: "x" } }).outcome).toBe("doubtful");
  });

  it("REQ-10559: GetBookingDetails normaliza el estado (CONFIRMED/CANCELED o 1/0) y no expone neto", () => {
    const base = { BookingReference: "TP-1001", BookingConfirmation: "CONF-9", TravelDate: "2027-01-15T00:00:00", Total: 222, Currency: "USD", Adu: 2, Child: 1, Inf: 0, ListTourBooking: [{ TourId: 1234, NettAmount: 192 }] };
    expect(parseBookingDetails({ ...base, Status: "CONFIRMED" })).toMatchObject({ status: "confirmed", total: 222, travelDate: "2027-01-15", adu: 2 });
    expect(parseBookingDetails({ ...base, Status: "1" }).status).toBe("confirmed");
    expect(parseBookingDetails({ ...base, Status: "CANCELED" }).status).toBe("canceled");
    expect(parseBookingDetails({ ...base, Status: "0" }).status).toBe("canceled");
    expect(parseBookingDetails({ ...base, Status: "???" }).status).toBe("unknown");
    expect(parseBookingDetails(null).status).toBe("unknown");
    expect(JSON.stringify(parseBookingDetails({ ...base, Status: "1" }))).not.toMatch(/192|Nett/);
  });

  it("REQ-10559: CancelBooking devuelve si se canceló y el monto de cancelación, sin neto", () => {
    expect(parseCancelBooking({ RequestStatus: { Status: 0 }, BookingConfirmation: "CONF-9", TotalCancelAmount: 0, Currency: "USD", ModoTest: true })).toEqual({ outcome: "canceled", bookingConfirmation: "CONF-9", totalCancelAmount: 0, currency: "USD", modoTest: true, error: null });
    expect(parseCancelBooking({ RequestStatus: { Status: 1, Error: { ErrorCode: "C1", ErrorMessage: "Fuera de plazo" } } })).toMatchObject({ outcome: "rejected", error: { code: "C1" } });
    expect(parseCancelBooking("basura").outcome).toBe("doubtful");
  });
});
