import { describe, it, expect, vi } from "vitest";
import { createTangolApi, TangolError } from "./api";
import { signRequest } from "../booking/lib/signature";

const config = { gatewayUrl: "https://pasarela.travelpuzzle.com.mx/", secret: "s3cr3t" };

function fakeFetch(json: unknown, status = 200) {
  return vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(json), { status }));
}

const sent = (f: ReturnType<typeof fakeFetch>) => {
  const [url, init] = f.mock.calls[0];
  return { url, init: init!, body: JSON.parse(String(init!.body)) };
};

describe("createTangolApi (por la pasarela)", () => {
  it("REQ-1552: llama solo a la pasarela /tangol con la firma HMAC; nunca a Tangol directo", async () => {
    const f = fakeFetch({ ListCountries: [] });
    const api = createTangolApi({ config, fetch: f as unknown as typeof fetch, now: () => 1_800_000_000_000 });
    await api.getCountries();
    const { url, init, body } = sent(f);
    expect(url).toBe("https://pasarela.travelpuzzle.com.mx/tangol");
    expect(body).toEqual({ op: "getCountries", payload: {} });
    const h = init.headers as Record<string, string>;
    expect(h["x-tp-timestamp"]).toBe("1800000000000");
    expect(h["x-tp-signature"]).toBe(await signRequest("s3cr3t", "1800000000000", String(init.body)));
    expect(f.mock.calls.some((c) => String(c[0]).includes("tangol.com"))).toBe(false);
  });

  it("REQ-1552: si la pasarela responde error lanza TangolError con su status", async () => {
    const f = fakeFetch({ error: "Tangol no configurado" }, 503);
    const api = createTangolApi({ config, fetch: f as unknown as typeof fetch });
    const err = await api.getCountries().catch((e) => e);
    expect(err).toBeInstanceOf(TangolError);
    expect(err.status).toBe(503);
    expect(err.message).toBe("Tangol no configurado");
  });

  it("REQ-1541: destinos y tours se validan; un tour malo se descarta y se cuenta", async () => {
    const f1 = fakeFetch({ ListDestinations: [{ Id: 7, Description: "Buenos Aires", CountryCode: "AR", ToursQty: 3 }] });
    const dest = await createTangolApi({ config, fetch: f1 as unknown as typeof fetch }).getDestinations("AR");
    expect(dest.items).toEqual([{ id: 7, name: "Buenos Aires", countryCode: "AR", toursQty: 3 }]);
    expect(sent(f1).body).toEqual({ op: "getDestinations", payload: { countryCode: "AR" } });

    const f2 = fakeFetch({ ListTours: [{ TourId: 1, Name: "City tour", MinRate: 30, Currency: 0, UrlTour: "https://tangol.com/x" }, { Name: "sin id" }] });
    const res = await createTangolApi({ config, fetch: f2 as unknown as typeof fetch }).getTourList({ destinationId: 7, languageCode: 1, currency: 0, includeDetails: true });
    expect(res.items.map((t) => t.tourId)).toEqual([1]);
    expect(res.discarded).toBe(1);
    expect(sent(f2).body).toEqual({ op: "getTourList", payload: { destinationId: 7, languageCode: 1, currency: 0, includeDetails: true } });
  });

  it("REQ-1542: pide las tarifas con tourId, idioma y moneda", async () => {
    const f = fakeFetch({ TourId: 1, ListTourOption: [], ListTourRate: [], ListBlackDate: [] });
    const r = await createTangolApi({ config, fetch: f as unknown as typeof fetch }).getTourRates({ tourId: 1, languageCode: "1", currency: "0" });
    expect(r.tourId).toBe(1);
    expect(sent(f).body).toEqual({ op: "getTourRates", payload: { tourId: 1, languageCode: "1", currency: "0" } });
  });
});

describe("REQ-3517: el cliente entrega la respuesta íntegra antes de validarla (copia exacta)", () => {
  it("REQ-3517: onRaw recibe la operación, los parámetros y el cuerpo tal cual, con el neto que Zod descarta", async () => {
    const cuerpo = { TourId: 9, Currency: "USD", ListTourOption: [], ListTourRate: [{ NetRate: 80, Utilidad: 20 }], ListBlackDate: [] };
    const onRaw = vi.fn();
    const api = createTangolApi({ config, fetch: fakeFetch(cuerpo) as unknown as typeof fetch, onRaw });
    await api.getTourRates({ tourId: 9, languageCode: "1", currency: "0" });
    expect(onRaw).toHaveBeenCalledWith("getTourRates", { tourId: 9, languageCode: "1", currency: "0" }, cuerpo);
  });

  it("REQ-3517: también en países, destinos y lista de tours, y antes de validar (un cuerpo inválido igual llega)", async () => {
    const onRaw = vi.fn();
    const api = createTangolApi({ config, fetch: fakeFetch({ ListTours: [{ basura: true }] }) as unknown as typeof fetch, onRaw });
    const lista = await api.getTourList({ destinationId: 7, languageCode: 0, currency: 0 });
    expect(lista.discarded).toBe(1);
    expect(onRaw).toHaveBeenCalledWith("getTourList", { destinationId: 7, languageCode: 0, currency: 0 }, { ListTours: [{ basura: true }] });
  });

  it("REQ-3517: si onRaw falla, la lectura sigue y devuelve lo validado", async () => {
    const onRaw = vi.fn(async () => { throw new Error("disco lleno"); });
    const api = createTangolApi({ config, fetch: fakeFetch({ ListCountries: [] }) as unknown as typeof fetch, onRaw });
    await expect(api.getCountries()).resolves.toEqual(expect.objectContaining({ items: [] }));
  });

  it("REQ-3517: sin onRaw el cliente funciona igual que hoy", async () => {
    const api = createTangolApi({ config, fetch: fakeFetch({ ListCountries: [] }) as unknown as typeof fetch });
    await expect(api.getCountries()).resolves.toEqual(expect.objectContaining({ items: [] }));
  });
});

describe("createTangolApi · reservas (REQ-10561)", () => {
  const payload = { bookingReference: "TP-ABC123", languageCode: "0", currency: "USD", adults: 1, children: 0, infants: 0, contactEmail: "ana@example.com", contactPhone: "+52 55", comments: "", travellers: [{ ageBand: 0 as const, firstName: "Ana", lastName: "Pérez" }], tours: [{ type: 2, tourId: "1234", tourDate: "2027-01-15T00:00:00", quotationDate: "2026-12-05T15:00:00", tourOption: "AM", tourOptionCode: "AM-01", currency: 1, adults: 1, children: 0, infants: 0 }], idempotencyKey: "intento-1" };

  it("REQ-10561: makeBooking manda op makeBooking a la pasarela (nunca ModoTest desde aquí) y clasifica la respuesta", async () => {
    const f = fakeFetch({ RequestStatus: { Status: 0 }, BookingReference: "TP-ABC123", BookingConfirmation: "TG-999", Currency: "USD", TotalRackAmount: 90, ModoTest: true });
    const api = createTangolApi({ config, fetch: f as unknown as typeof fetch });
    const r = await api.makeBooking(payload);
    const { body } = sent(f);
    expect(body.op).toBe("makeBooking");
    expect(body.payload).toEqual(payload);
    expect(JSON.stringify(body)).not.toMatch(/ModoTest/i);
    expect(r).toEqual({ kind: "confirmed", confirmation: "TG-999", reference: "TP-ABC123", total: 90, currency: "USD", modoTest: true });
  });

  it("REQ-10561: un 422 de la pasarela (Tangol rechazó) se clasifica como rechazada sin lanzar; un 502 o timeout es dudosa", async () => {
    const f = fakeFetch({ RequestStatus: { Status: 1, Error: { ErrorCode: "NOAVAIL", ErrorMessage: "Sin cupo" } }, ModoTest: true }, 422);
    const api = createTangolApi({ config, fetch: f as unknown as typeof fetch });
    expect(await api.makeBooking(payload)).toEqual({ kind: "rejected", code: "NOAVAIL", message: "Sin cupo", modoTest: true });

    const f2 = fakeFetch({ error: "Tangol no disponible" }, 502);
    const api2 = createTangolApi({ config, fetch: f2 as unknown as typeof fetch });
    expect(await api2.makeBooking(payload)).toEqual({ kind: "doubtful", reason: "sin cuerpo" });

    const f3 = vi.fn(async () => { throw Object.assign(new Error("t"), { name: "TimeoutError" }); });
    const api3 = createTangolApi({ config, fetch: f3 as unknown as typeof fetch });
    expect(await api3.makeBooking(payload)).toEqual({ kind: "doubtful", reason: "sin cuerpo" });
  });

  it("REQ-10561: getBookingDetails y cancelBooking van por la pasarela y devuelven el cuerpo tal cual (ya sin neto)", async () => {
    const f = fakeFetch({ BookingReference: "TP-ABC123", BookingConfirmation: "TG-999", Status: "CONFIRMED" });
    const api = createTangolApi({ config, fetch: f as unknown as typeof fetch });
    const d = await api.getBookingDetails({ bookingReference: "TP-ABC123", bookingConfirmation: "TG-999" });
    expect(sent(f).body).toEqual({ op: "getBookingDetails", payload: { bookingReference: "TP-ABC123", bookingConfirmation: "TG-999" } });
    expect(d).toEqual({ BookingReference: "TP-ABC123", BookingConfirmation: "TG-999", Status: "CONFIRMED" });

    const f2 = fakeFetch({ RequestStatus: { Status: 0 }, BookingConfirmation: "TG-999", TotalCancelAmount: 0 });
    const api2 = createTangolApi({ config, fetch: f2 as unknown as typeof fetch });
    const c = await api2.cancelBooking({ bookingReference: "TP-ABC123", bookingConfirmation: "TG-999", languageCode: 0, currency: "USD", comments: "cliente" });
    expect(sent(f2).body.op).toBe("cancelBooking");
    expect(c).toEqual({ RequestStatus: { Status: 0 }, BookingConfirmation: "TG-999", TotalCancelAmount: 0 });
  });
});
