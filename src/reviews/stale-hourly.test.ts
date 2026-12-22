// REQ-11454 (20-12-2026, run 50587607436): el cron de cada minuto leía los 300 tours más reseñados y su caché (300 + 4×~180
// filas × ~1,045 corridas = 1.04 M al día) aunque casi nunca hay reseñas vencidas (duran 7 días). La lista se calcula una
// vez por hora y cada minuto solo confirma por llave los que va a refrescar.
import { describe, expect, it, vi } from "vitest";
import { STALE_POOL, withHourlyStaleList, type ReviewRepo } from "./service";

const repo = (stale: number[], caches: Record<number, Date>) => ({
  getCache: vi.fn(async (id: number) => (caches[id] ? { fetchedAt: caches[id], totalObjects: 1 } : null)),
  listByTour: vi.fn(), listRecent: vi.fn(), saveTourReviews: vi.fn(),
  listStaleTours: vi.fn(async () => stale),
}) as unknown as ReviewRepo & { listStaleTours: ReturnType<typeof vi.fn>; getCache: ReturnType<typeof vi.fn> };

const memo = () => { const m = new Map<string, unknown>(); return <T>(k: string, load: () => Promise<T>) => (m.has(k) ? Promise.resolve(m.get(k) as T) : load().then((v) => (m.set(k, v), v))); };

describe("REQ-11454: reseñas vencidas desde una lista por hora", () => {
  const corte = new Date("2026-12-13T00:00:00Z");
  it("REQ-11454: dos corridas leen la lista grande una vez; la segunda salta lo ya refrescado", async () => {
    const caches: Record<number, Date> = {};
    const r = repo([1, 2, 3, 4], caches);
    const w = withHourlyStaleList(r, memo());
    expect(await w.listStaleTours(2, corte)).toEqual([1, 2]);
    caches[1] = caches[2] = new Date("2026-12-20T00:00:00Z"); // se refrescaron
    expect(await w.listStaleTours(2, corte)).toEqual([3, 4]);
    expect(r.listStaleTours).toHaveBeenCalledTimes(1);
    expect(r.listStaleTours).toHaveBeenCalledWith(STALE_POOL, corte);
  });
  it("REQ-11454: con la lista vacía no se lee nada más", async () => {
    const r = repo([], {});
    const w = withHourlyStaleList(r, memo());
    expect(await w.listStaleTours(5, corte)).toEqual([]);
    expect(r.getCache).not.toHaveBeenCalled();
  });
  it("REQ-11454: la lista cubre una hora de corridas (60 × 5 tours)", () => {
    expect(STALE_POOL).toBe(300);
  });
});

describe("REQ-11454: el cron de sync usa la lista por hora", () => {
  it("REQ-11454: la ruta envuelve el repo de reseñas con withHourlyStaleList y una caché de 1 h", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync("src/app/api/cron/sync-tours/route.ts", "utf8");
    expect(src).toMatch(/withHourlyStaleList\(createReviewRepo\(prisma, getD1\(\)\), \(k, load\) => cached\(k, \{ ttlSec: 3600, staleSec: 0 \}, load\)\)/);
  });
});
