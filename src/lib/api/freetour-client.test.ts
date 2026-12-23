import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { FreeTourClient, HttpError } from "./freetour-client";

const okLogin = () => new Response(JSON.stringify({ data: { token: { accessToken: "t", expiresAt: new Date(Date.now() + 3600_000).toISOString() } } }));

describe("REQ-11056: cliente en vivo de FREETOUR sin llamadas sin tope ni login en bucle", () => {
  beforeEach(() => { vi.stubEnv("FREETOUR_EMAIL", "e"); vi.stubEnv("FREETOUR_PASSWORD", "p"); });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("REQ-11056: login, tours, ficha, países y ciudades llevan señal de tiempo máximo", async () => {
    const signals: unknown[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      signals.push(init?.signal);
      return String(url).endsWith("/login") ? okLogin() : new Response(JSON.stringify({ data: {} }));
    }));
    const c = new FreeTourClient();
    await c.fetchTours(1); await c.fetchTourById(1); await c.fetchCountries(); await c.fetchCities(1);
    expect(signals.length).toBe(5);
    for (const s of signals) expect(s).toBeInstanceOf(AbortSignal);
  });

  it("REQ-11056: si el login falla, las llamadas siguientes no vuelven a intentar login en el mismo minuto", async () => {
    const f = vi.fn(async () => new Response("bloqueado", { status: 401 }));
    vi.stubGlobal("fetch", f);
    const c = new FreeTourClient();
    await expect(c.fetchTours(1)).rejects.toThrow();
    await expect(c.fetchTours(2)).rejects.toThrow(/espera/i);
    expect(f).toHaveBeenCalledTimes(1);
  });
});

describe("REQ-11009: un solo fetchWithReauth con HttpError tipado", () => {
  beforeEach(() => { vi.stubEnv("FREETOUR_EMAIL", "e"); vi.stubEnv("FREETOUR_PASSWORD", "p"); });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  const conRespuestas = (...estados: number[]) => {
    const f = vi.fn(async (url: string) =>
      String(url).endsWith("/login") ? okLogin() : new Response(JSON.stringify({ data: { ok: true } }), { status: estados.shift() ?? 200 }));
    vi.stubGlobal("fetch", f);
    return f;
  };

  it("REQ-11009: ante un 401 renueva el token y repite una sola vez", async () => {
    const f = conRespuestas(401, 200);
    await expect(new FreeTourClient().fetchTourById(7)).resolves.toEqual({ data: { ok: true } });
    expect(f.mock.calls.map(([u]) => String(u).split("v.2.0")[1])).toEqual(["/login", "/tours/7", "/login", "/tours/7"]);
    for (const [, init] of f.mock.calls as unknown as [string, RequestInit?][]) expect(init?.signal).toBeInstanceOf(AbortSignal); // REQ-10664
  });

  it("REQ-11009: el fallo sale como HttpError con su código", async () => {
    conRespuestas(401, 404);
    const error = await new FreeTourClient().fetchEventDetailById(9).catch((e) => e);
    expect(error).toBeInstanceOf(HttpError);
    expect(error.status).toBe(404);
  });
});
