import { describe, it, expect, vi } from "vitest";
import { createTourcmsApi, TourcmsError } from "./api";
import { signTourcms, stringToSign } from "./lib/signature";

const config = { baseUrl: "https://api.tourcms.com", agentId: 126, apiKey: "k", channelId: 3930 };
const NOW = 1_796_933_298_000;

function fakeFetch(body: string, status = 200) {
  return vi.fn(async (_url: string, _init?: RequestInit) => new Response(body, { status }));
}

describe("createTourcmsApi", () => {
  it("REQ-11174: firma cada llamada con canal, agente, verbo, hora y ruta", async () => {
    const f = fakeFetch("<response><error>OK</error></response>");
    const api = createTourcmsApi({ config, fetch: f as unknown as typeof fetch, now: () => NOW });
    await api.showTour(107);
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("https://api.tourcms.com/c/tour/show.xml?id=107");
    const headers = init!.headers as Record<string, string>;
    const expected = await signTourcms("k", stringToSign(3930, 126, "GET", 1796933298, "/c/tour/show.xml?id=107"));
    expect(headers.Authorization).toBe(`TourCMS 3930:126:${expected}`);
    expect(headers["x-tourcms-date"]).toBe("1796933298");
  });

  it("REQ-11174: reserva en dos pasos y cancela por API (POST con XML)", async () => {
    const f = vi.fn(async (url: string) => {
      if (url.endsWith("/start.xml")) return new Response("<response><error>OK</error><booking><booking_id>9</booking_id><unavailable_component_count>0</unavailable_component_count></booking></response>");
      if (url.endsWith("/commit.xml")) return new Response("<response><error>OK</error><booking><booking_id>9</booking_id><status>2</status></booking></response>");
      return new Response("<response><error>OK</error></response>");
    });
    const api = createTourcmsApi({ config, fetch: f as unknown as typeof fetch, now: () => NOW });
    const start = await api.startBooking({ totalCustomers: 1, components: [{ componentKey: "K1" }], customers: [{ firstname: "A", surname: "B" }] });
    expect(start.kind).toBe("held");
    expect((await api.commitBooking("9")).kind).toBe("confirmed");
    expect(await api.cancelBooking("9")).toEqual({ kind: "cancelled", already: false });
    const methods = f.mock.calls.map((c) => (c as unknown as [string, RequestInit])[1].method);
    expect(methods).toEqual(["POST", "POST", "POST"]);
  });

  it("REQ-11174: un error HTTP o un código distinto de OK en lecturas lanza TourcmsError", async () => {
    const api500 = createTourcmsApi({ config, fetch: fakeFetch("", 500) as unknown as typeof fetch });
    await expect(api500.listTours()).rejects.toBeInstanceOf(TourcmsError);
    const apiErr = createTourcmsApi({ config, fetch: fakeFetch("<response><error>NOTFOUND</error></response>") as unknown as typeof fetch });
    await expect(apiErr.showTour(1)).rejects.toMatchObject({ code: "NOTFOUND" });
  });

  it("REQ-11174: la prueba de conexión firma con canal 0", async () => {
    const f = fakeFetch("<response><error>OK</error></response>");
    const api = createTourcmsApi({ config, fetch: f as unknown as typeof fetch, now: () => NOW });
    await api.rateLimitStatus();
    const headers = (f.mock.calls[0][1] as RequestInit).headers as Record<string, string>;
    expect(headers.Authorization.startsWith("TourCMS 0:126:")).toBe(true);
  });
});
