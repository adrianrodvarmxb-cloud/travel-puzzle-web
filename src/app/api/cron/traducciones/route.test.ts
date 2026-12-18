// REQ-11427 / REQ-11033 / REQ-11529: ruta del cron de traducciones (protegida con CRON_SECRET; apagada no hace nada).
// npx vitest run src/app/api/cron/traducciones/route.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const corridas: unknown[] = [];
vi.mock("@/traducciones/deps", () => ({
  traduccionesDeps: async (env: Record<string, string | undefined>, now: Date) => ({ env, now }),
}));
vi.mock("@/traducciones/cron", () => ({
  correrTraducciones: async (d: unknown) => { corridas.push(d); return { ok: true, llamadas: 1, viajes: [], tours: [], errores: [], saltos: [] }; },
}));

const { GET } = await import("./route");
const SECRET = "secreto-de-prueba-123";
const req = (auth?: string) => new Request("https://internal/api/cron/traducciones", { headers: auth ? { authorization: auth } : {} });

describe("REQ-11427: ruta /api/cron/traducciones", () => {
  beforeEach(() => { vi.stubEnv("CRON_SECRET", SECRET); corridas.length = 0; });
  afterEach(() => vi.unstubAllEnvs());

  it("REQ-11529 REQ-11427: sin el secreto del cron responde 401", async () => {
    expect((await GET(req())).status).toBe(401);
    expect((await GET(req("Bearer otro"))).status).toBe(401);
  });

  it("REQ-11529 REQ-11427: con LOCALE_URLS_ENABLED en \"true\" (como hoy) no corre: skipped", async () => {
    vi.stubEnv("LOCALE_URLS_ENABLED", "true");
    const r = await GET(req(`Bearer ${SECRET}`));
    expect(await r.json()).toEqual({ success: true, skipped: true });
    expect(corridas).toHaveLength(0);
  });

  it("REQ-11529 REQ-11427: con «traducir-viajes» corre una vez y regresa el reporte", async () => {
    vi.stubEnv("LOCALE_URLS_ENABLED", "true,traducir-viajes");
    const r = await GET(req(`Bearer ${SECRET}`));
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ success: true, llamadas: 1 });
    expect(corridas).toHaveLength(1);
  });
});
