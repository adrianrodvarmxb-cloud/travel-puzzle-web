import { describe, it, expect, vi } from "vitest";
import { createTangolApi } from "./api";

const config = { gatewayUrl: "https://pasarela.travelpuzzle.com.mx", secret: "s3cr3t" };
const fetchOk = (json: unknown) => vi.fn(async (_u: string, _i?: RequestInit) => new Response(JSON.stringify(json), { status: 200 }));

describe("REQ-10559: cliente de reservas de Tangol por la pasarela", () => {
  it("REQ-10559: makeBooking va a la pasarela con op makeBooking y entrega el resultado validado sin neto; nunca guarda la copia cruda", async () => {
    const f = fetchOk({ RequestStatus: { Status: 0 }, BookingReference: "TP-1", BookingConfirmation: "C-1", Currency: "USD", TotalRackAmount: 100, TotalNettAmount: 80, TotalCommission: 20, ModoTest: true, listTourBookingResponse: [] });
    const onRaw = vi.fn();
    const api = createTangolApi({ config, fetch: f as unknown as typeof fetch, onRaw });
    const r = await api.makeBooking({
      idempotencyKey: "k", bookingReference: "TP-1", languageCode: "ESP", currency: "USD", contactEmail: "a@example.com",
      travellers: [{ ageBand: "ADU", firstName: "A", lastName: "B" }],
      tour: { tourId: 9, optionCode: "68", date: "2027-01-15", currency: 1 },
    });
    const body = JSON.parse(String(f.mock.calls[0][1]!.body));
    expect(f.mock.calls[0][0]).toBe("https://pasarela.travelpuzzle.com.mx/tangol");
    expect(body.op).toBe("makeBooking");
    expect(body.payload.modoTest).toBe(true);
    expect(r.outcome).toBe("confirmed");
    expect(JSON.stringify(r)).not.toMatch(/Nett|80|Commission/);
    expect(onRaw).not.toHaveBeenCalled();
  });

  it("REQ-10559: getBookingDetails y cancelBooking usan sus operaciones y validan", async () => {
    const f1 = fetchOk({ Status: "CONFIRMED", BookingConfirmation: "C-1" });
    const api1 = createTangolApi({ config, fetch: f1 as unknown as typeof fetch });
    expect((await api1.getBookingDetails({ bookingReference: "TP-1", bookingConfirmation: "C-1" })).status).toBe("confirmed");
    expect(JSON.parse(String(f1.mock.calls[0][1]!.body))).toEqual({ op: "getBookingDetails", payload: { bookingReference: "TP-1", bookingConfirmation: "C-1", languageCode: 0 } });
    const f2 = fetchOk({ RequestStatus: { Status: 0 }, BookingConfirmation: "C-1", TotalCancelAmount: 0, Currency: "USD", ModoTest: true });
    const api2 = createTangolApi({ config, fetch: f2 as unknown as typeof fetch });
    expect((await api2.cancelBooking({ bookingReference: "TP-1", bookingConfirmation: "C-1", currency: "USD" })).outcome).toBe("canceled");
    expect(JSON.parse(String(f2.mock.calls[0][1]!.body))).toEqual({ op: "cancelBooking", payload: { bookingReference: "TP-1", bookingConfirmation: "C-1", languageCode: 0, currency: "USD", modoTest: true } });
  });
});

describe("REQ-11151: respuestas 4xx de Tangol en reservas", () => {
  const input = {
    idempotencyKey: "k", bookingReference: "TP-1", languageCode: "ESP", currency: "USD", contactEmail: "a@example.com",
    travellers: [{ ageBand: "ADU" as const, firstName: "A", lastName: "B" }],
    tour: { tourId: 9, optionCode: "68", date: "2027-01-15", currency: 1 as const },
  };
  it("REQ-11151: un 400 con RequestStatus se entrega como resultado (rechazada), no como error de la pasarela", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ RequestStatus: { Status: 1, Error: { ErrorCode: "E12", ErrorMessage: "Fecha no disponible" } }, ModoTest: true }), { status: 400 }));
    const api = createTangolApi({ config, fetch: f as unknown as typeof fetch });
    const r = await api.makeBooking(input);
    expect(r.outcome).toBe("rejected");
    expect(r.error).toEqual({ code: "E12", message: "Fecha no disponible" });
  });
  it("REQ-11151: un 400 sin RequestStatus dice qué contestó Tangol (Message y nombres de campos), sin valores", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ Message: "The request is invalid.", ModelState: { "request.listTravellers[0].BirthDate": ["The value 'Ana' is not valid"] } }), { status: 400 }));
    const api = createTangolApi({ config, fetch: f as unknown as typeof fetch });
    await expect(api.makeBooking(input)).rejects.toThrow(/400.*The request is invalid\..*request\.listTravellers\[0\]\.BirthDate/);
    await expect(api.makeBooking(input)).rejects.not.toThrow(/Ana/);
  });
});
