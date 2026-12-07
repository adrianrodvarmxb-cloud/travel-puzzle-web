// REQ-3416: cron diario del catálogo de Big Bus (worker → /api/cron/bigbus-sync con CRON_SECRET; con la bandera apagada no hace nada).
// Prueba de caracterización (el código ya estaba en main sin prueba que citara el folio). npx vitest run src/app/api/cron/bigbus-sync/route.test.ts
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CatalogSyncDeps } from "@/octo/catalog-sync";

const kvStore = new Map<string, string>();
const saves: unknown[] = [];
const avisos: unknown[] = [];
let api: CatalogSyncDeps["api"] = null;

vi.mock("@/cache/kv-binding", () => ({
  cacheKvText: () => ({
    get: async (k: string) => kvStore.get(k) ?? null,
    put: async (k: string, v: string) => void kvStore.set(k, v),
  }),
}));
vi.mock("@/notifications/aviso-po", () => ({
  avisarPO: async (msg: unknown) => void avisos.push(msg),
  canalesAvisoPODesdeEntorno: () => [],
}));
vi.mock("@/notifications/resend", () => ({ sendEmail: async () => undefined }));
vi.mock("@/octo/sync-deps", () => ({
  catalogSyncDeps: (now: Date): CatalogSyncDeps => ({
    api,
    store: { load: async () => null, save: async (p) => void saves.push(p) },
    cityRefs: [],
    map: {} as CatalogSyncDeps["map"],
    now,
    runId: `bigbus-octo-${now.toISOString()}`,
  }),
}));

const { GET } = await import("./route");
const SECRET = "secreto-de-prueba-123";
const req = (auth?: string) => new Request("https://internal/api/cron/bigbus-sync", { headers: auth ? { authorization: auth } : {} });

describe("REQ-3416: ruta del cron de Big Bus", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-06T12:20:00Z"));
    vi.stubEnv("CRON_SECRET", SECRET);
    kvStore.clear();
    saves.length = 0;
    avisos.length = 0;
    api = null;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("REQ-3416: sin el Bearer de CRON_SECRET responde 401 y no corre nada", async () => {
    expect((await GET(req())).status).toBe(401);
    expect((await GET(req("Bearer otro-secreto-xxxxxx"))).status).toBe(401);
    expect(saves).toHaveLength(0);
  });

  it("REQ-3416: con la bandera apagada (sin API) no hace nada: disabled, sin plan, sin marca en KV ni aviso", async () => {
    const res = await GET(req(`Bearer ${SECRET}`));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "disabled" });
    expect(saves).toHaveLength(0);
    expect(avisos).toHaveLength(0);
  });

  it("REQ-3416: si ya salió bien hoy, se salta sin llamar a la API", async () => {
    kvStore.set("bigbus:ok:2026-12-06", "ok");
    const getProducts = vi.fn();
    api = { getProducts } as unknown as CatalogSyncDeps["api"];
    const res = await GET(req(`Bearer ${SECRET}`));
    expect(await res.json()).toMatchObject({ status: "skipped" });
    expect(getProducts).not.toHaveBeenCalled();
  });

  it("REQ-3416: el Worker llama a /api/cron/bigbus-sync con el Bearer de CRON_SECRET dentro de la ventana de 12:20 UTC", () => {
    const worker = readFileSync(resolve(__dirname, "../../../../../worker.ts"), "utf8");
    const bloque = worker.slice(worker.indexOf("if (enVentanaBigBus(now))"), worker.indexOf("if (enVentanaBigBus(now))") + 400);
    expect(bloque).toContain('"https://internal/api/cron/bigbus-sync"');
    expect(bloque).toContain("authorization: `Bearer ${env.CRON_SECRET}`");
  });
});
