import { describe, expect, it, vi } from "vitest";
import { createHotelbedsApi, createHotelbedsActivitiesApi, createHotelbedsTransfersApi, HOTELBEDS_ACTIVITIES_TEST_BASE, HOTELBEDS_TEST_BASE, HotelbedsError } from "./api";

function fakeFetch(status: number, body: unknown) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status }));
}

describe("cliente de Hotelbeds", () => {
  it("REQ-10966: firma cada llamada y solo va al ambiente de prueba", async () => {
    const f = fakeFetch(200, { status: "OK" });
    const api = createHotelbedsApi({ apiKey: "k", secret: "s", fetch: f, now: () => 1766000000_000 });
    await api.cancelar("1-123", "SIMULATION");
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${HOTELBEDS_TEST_BASE}/bookings/1-123?cancellationFlag=SIMULATION`);
    expect(url.startsWith("https://api.test.hotelbeds.com/")).toBe(true);
    expect(init.method).toBe("DELETE");
    expect((init.headers as Record<string, string>)["X-Signature"]).toMatch(/^[0-9a-f]{64}$/);
  });

  it("REQ-10966: un error de negocio se devuelve; un 403 sin cuerpo de error lanza", async () => {
    const negocio = createHotelbedsApi({ apiKey: "k", secret: "s", fetch: fakeFetch(400, { error: { code: "INSUFFICIENT_ALLOTMENT" } }) });
    await expect(negocio.reservar({})).resolves.toEqual({ error: { code: "INSUFFICIENT_ALLOTMENT" } });
    const cuota = createHotelbedsApi({ apiKey: "k", secret: "s", fetch: fakeFetch(403, "Over Qps") });
    await expect(cuota.status()).rejects.toBeInstanceOf(HotelbedsError);
  });

  it("REQ-10966: sin llaves no se crea", () => {
    expect(() => createHotelbedsApi({ apiKey: "", secret: "s", fetch: fakeFetch(200, {}) })).toThrow();
  });
});

describe("REQ-11698: cliente de la Activities API de Hotelbeds", () => {
  it("REQ-11698: va a activity-api 3.0 del ambiente de prueba, firmado, con el idioma en la ruta de la reserva", async () => {
    const f = fakeFetch(200, {});
    const api = createHotelbedsActivitiesApi({ apiKey: "k", secret: "s", fetch: f, now: () => 1766000000_000 });
    await api.reservar({});
    await api.cancelar("102-1", "SIMULATION");
    const [u1, i1] = f.mock.calls[0] as unknown as [string, RequestInit];
    const [u2, i2] = f.mock.calls[1] as unknown as [string, RequestInit];
    expect([u1, i1.method]).toEqual([`${HOTELBEDS_ACTIVITIES_TEST_BASE}/bookings`, "PUT"]);
    expect([u2, i2.method]).toEqual(["https://api.test.hotelbeds.com/activity-api/3.0/bookings/en/102-1?cancellationFlag=SIMULATION", "DELETE"]);
    expect((i2.headers as Record<string, string>)["X-Signature"]).toMatch(/^[0-9a-f]{64}$/);
  });
  it("REQ-11698: sin llaves de actividades no se crea", () => {
    expect(() => createHotelbedsActivitiesApi({ apiKey: "k", secret: "", fetch: fakeFetch(200, {}) })).toThrow();
  });
});

describe("REQ-11699: cliente de la Transfers API de Hotelbeds", () => {
  it("REQ-11699: va a transfer-api 1.0 del ambiente de prueba; la simulación de cancelación lleva simulation=true", async () => {
    const f = fakeFetch(200, {});
    const api = createHotelbedsTransfersApi({ apiKey: "k", secret: "s", fetch: f });
    await api.cancelar("102-2", true);
    await api.cancelar("102-2", false);
    const urls = f.mock.calls.map((c) => (c as unknown as [string, RequestInit])[0]);
    expect(urls).toEqual([
      "https://api.test.hotelbeds.com/transfer-api/1.0/bookings/en/reference/102-2?simulation=true",
      "https://api.test.hotelbeds.com/transfer-api/1.0/bookings/en/reference/102-2",
    ]);
  });
});
