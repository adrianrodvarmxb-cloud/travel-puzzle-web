import { describe, it, expect, vi } from "vitest";
import { createFreetourApi } from "./api";
import { FREETOUR_HOSTS } from "./lib/hosts";

const config = { environment: "stage" as const, apiVersion: "2.0" as const, baseUrl: FREETOUR_HOSTS.stage, email: "e", password: "p" };

function fakeFetch() {
  return vi.fn(async (url: string) => {
    if (url.endsWith("/login")) {
      return new Response(JSON.stringify({ data: { token: { accessToken: "tok" } }, status: 200 }));
    }
    return new Response(JSON.stringify({ data: [], status: 200 }));
  });
}

describe("createFreetourApi", () => {
  it("hace login y la consulta contra el mismo host", async () => {
    const fetchImpl = fakeFetch();
    const api = createFreetourApi({ config, fetch: fetchImpl as unknown as typeof fetch });
    await api.get("/countries");
    const urls = fetchImpl.mock.calls.map((c) => c[0]);
    expect(urls).toEqual([`${FREETOUR_HOSTS.stage}/login`, `${FREETOUR_HOSTS.stage}/countries`]);
  });

  it("puede llamar a v.2.1 en el mismo host", async () => {
    const fetchImpl = fakeFetch();
    const api = createFreetourApi({ config, fetch: fetchImpl as unknown as typeof fetch });
    await api.get("/tours/1/reviews", { version: "2.1" });
    expect(fetchImpl.mock.calls[1][0]).toBe("https://stage.freetour.dev/partnersAPI/v.2.1/tours/1/reviews");
  });

  it("manda el token como Bearer y lo reutiliza", async () => {
    const fetchImpl = fakeFetch();
    const api = createFreetourApi({ config, fetch: fetchImpl as unknown as typeof fetch });
    await api.get("/countries");
    await api.get("/countries");
    const logins = fetchImpl.mock.calls.filter((c) => String(c[0]).endsWith("/login"));
    expect(logins).toHaveLength(1);
    const headers = ((fetchImpl.mock.calls[1] as unknown[])[1] as RequestInit).headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer tok");
  });

  it("propaga el status y el mensaje real de Freetour", async () => {
    const fetchImpl = vi.fn(async (url: string) =>
      url.endsWith("/login")
        ? new Response(JSON.stringify({ data: { token: { accessToken: "tok" } } }))
        : new Response(JSON.stringify({ data: { errorMessage: "Bookings are not allowed", errorCode: 0 }, status: 403 }), { status: 403 })
    );
    const api = createFreetourApi({ config, fetch: fetchImpl as unknown as typeof fetch });
    await expect(api.get("/booking/x")).rejects.toMatchObject({ status: 403, errorCode: 0, message: "Bookings are not allowed" });
  });

  it("REQ-077: un 429 trae el Retry-After para que el sync espere", async () => {
    const fetchImpl = vi.fn(async (url: string) =>
      url.endsWith("/login")
        ? new Response(JSON.stringify({ data: { token: { accessToken: "tok" } } }))
        : new Response("{}", { status: 429, headers: { "Retry-After": "120" } })
    );
    const api = createFreetourApi({ config, fetch: fetchImpl as unknown as typeof fetch });
    await expect(api.get("/tours?page=1")).rejects.toMatchObject({ status: 429, retryAfter: "120", login: false });
  });

  it("REQ-077: un login rechazado se marca como login para no reintentarlo en bucle", async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ data: { errorMessage: "Bad credentials", errorCode: 1 } }), { status: 401 }));
    const api = createFreetourApi({ config, fetch: fetchImpl as unknown as typeof fetch });
    await expect(api.get("/tours?page=1")).rejects.toMatchObject({ status: 401, login: true });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});

describe("REQ-11046: las llamadas del sync a FREETOUR tienen tope de tiempo", () => {
  it("REQ-11046: login y consulta llevan una señal de tiempo máximo", async () => {
    const signals: unknown[] = [];
    const f = vi.fn(async (url: string, init?: RequestInit) => {
      signals.push(init?.signal);
      return url.endsWith("/login") ? new Response(JSON.stringify({ data: { token: { accessToken: "t" } } })) : new Response(JSON.stringify({ data: [] }));
    });
    await createFreetourApi({ config: { baseUrl: "https://ft.x/partnersAPI/v.2.0", email: "e", password: "p" } as never, fetch: f as never }).get("/tours?page=1");
    expect(signals).toHaveLength(2);
    for (const s of signals) expect(s).toBeInstanceOf(AbortSignal);
  });
  it("REQ-11046: si vence el tiempo es un error de red (status 0) para que el sync lo reintente", async () => {
    const f = vi.fn(async () => { throw Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" }); });
    const err = await createFreetourApi({ config: { baseUrl: "https://ft.x/partnersAPI/v.2.0", email: "e", password: "p" } as never, fetch: f as never }).get("/x").catch((e) => e);
    expect(err.status).toBe(0);
  });
});

describe("REQ-11047: cada /login real se puede contar", () => {
  it("REQ-11047: registra una línea por login, no por petición", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const fetchImpl = vi.fn(async (u: string | URL | Request) => new Response(JSON.stringify(String(u).endsWith("/login") ? { data: { token: { accessToken: "t" } } } : { data: {} })));
    const api = createFreetourApi({ config, fetch: fetchImpl as never });
    await api.get("/a");
    await api.get("/b");
    expect(log.mock.calls.filter((c) => c[0] === "[freetour] login")).toHaveLength(1);
    log.mockRestore();
  });
});
