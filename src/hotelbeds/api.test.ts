import { describe, expect, it, vi } from "vitest";
import { createHotelbedsApi, HOTELBEDS_TEST_BASE, HotelbedsError } from "./api";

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
