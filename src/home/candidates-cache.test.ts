import { describe, it, expect, vi, beforeEach } from "vitest";

const { cached } = vi.hoisted(() => ({ cached: vi.fn((...a: unknown[]) => Promise.resolve(a.length ? {} : undefined)) }));
vi.mock("@/cache/edge", () => ({
  cached,
  cacheKey: (p: string, parts: Record<string, unknown>) => `${p}?${JSON.stringify(parts)}`,
  POLICY: { homeCatalogo: { ttlSec: 10800, staleSec: 86400 } },
}));

import { homeCandidatesMemo, homeGeoMemo, homeStatsMemo } from "./candidates-cache";

// REQ-11454 (reporte de D1 del 20-12-2026, run 50585884965): con la copia vencida servida y el rearmado en segundo plano,
// el candado global de KV decide quién lee D1 (sin `swr` el candado nunca se consultaba con una copia vencida a la mano).
describe("REQ-11454: memorias del inicio con copia vencida y rearmado en segundo plano", () => {
  beforeEach(() => cached.mockClear());
  it("REQ-11454: candidatas, cifras y geo piden swr", async () => {
    const load = async () => ({}) as never;
    await homeCandidatesMemo({ includePaid: true, tax: true }, load);
    await homeStatsMemo(load);
    await homeGeoMemo("hero" as never, load);
    expect(cached).toHaveBeenCalledTimes(3);
    for (const call of cached.mock.calls) expect(call[3]).toEqual({ swr: true });
  });
});
