import { describe, expect, it, vi } from "vitest";
import { BEMYGUEST_DEMO_BASE, BemyguestError, createBemyguestApi } from "./api";

describe("cliente de BeMyGuest", () => {
  it("REQ-11564: manda la clave en X-Authorization y solo va al servidor de demostración", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ success: { data: [] } })));
    const api = createBemyguestApi({ apiKey: "k", fetch: f as unknown as typeof fetch });
    await api.calendario("t-1", "2027-01-10", "2027-01-20");
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${BEMYGUEST_DEMO_BASE}/v2/product-types/t-1/price-lists?date_start=2027-01-10&date_end=2027-01-20`);
    expect((init.headers as Record<string, string>)["X-Authorization"]).toBe("k");
  });

  it("REQ-11564: una clave vencida (401) lanza; sin clave no se crea", async () => {
    const api = createBemyguestApi({ apiKey: "k", fetch: (async () => new Response("{}", { status: 401 })) as unknown as typeof fetch });
    await expect(api.config()).rejects.toBeInstanceOf(BemyguestError);
    expect(() => createBemyguestApi({ apiKey: "", fetch })).toThrow();
  });
});
