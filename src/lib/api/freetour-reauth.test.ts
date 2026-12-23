import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FreeTourClient } from "./freetour-client";
import { HttpError } from "./lib/http-error";
import { syncToursFromAPI } from "@/lib/db/sync/tour-sync";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

const login = () => new Response(JSON.stringify({ data: { token: { accessToken: "t", expiresAt: new Date(Date.now() + 3600_000).toISOString() } } }));

describe("REQ-11009: un solo GET con reingreso y error con código", () => {
  beforeEach(() => { vi.stubEnv("FREETOUR_EMAIL", "e"); vi.stubEnv("FREETOUR_PASSWORD", "p"); });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("REQ-11009: ante un 401 entra de nuevo una vez y repite; si vuelve a fallar, HttpError con el código", async () => {
    const respuestas = [401, 200];
    let logins = 0;
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (String(url).endsWith("/login")) { logins += 1; return login(); }
      return new Response("{}", { status: respuestas.shift() ?? 404 });
    }));
    const c = new FreeTourClient();
    await expect(c.fetchTourById(1)).resolves.toEqual({});
    expect(logins).toBe(2);
    const e = await c.fetchCountries().catch((x: unknown) => x);
    expect(e).toBeInstanceOf(HttpError);
    expect((e as HttpError).status).toBe(404);
  });

  it("REQ-11009: el sync legado no corre sin LEGACY_SYNC_ENABLED=\"true\"", async () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    expect(await syncToursFromAPI()).toMatchObject({ success: false, toursCount: 0 });
    expect(f).not.toHaveBeenCalled();
  });
});
