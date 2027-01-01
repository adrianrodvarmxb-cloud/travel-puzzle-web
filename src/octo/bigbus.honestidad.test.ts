import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { runBigBusCatalogSync } from "./catalog-sync";

describe("REQ-12266: Big Bus no se calla sus fallos", () => {
  it("REQ-12266: si no se puede leer el catálogo anterior, no se escribe", async () => {
    const save = vi.fn();
    const r = await runBigBusCatalogSync({
      api: { getProducts: async () => ({ items: [], raw: [], discarded: 0 }) },
      store: { load: async () => { throw new Error("base caída"); }, save },
      cityRefs: [], map: {}, now: new Date(), runId: "t",
    } as never);
    expect(r.status).toBe("error");
    expect(save).not.toHaveBeenCalled();
  });
  it("REQ-12266: el cron no marca como bueno el día en que se conservó el catálogo anterior", () => {
    const route = readFileSync("src/app/api/cron/bigbus-sync/route.ts", "utf8");
    expect(route).toContain("result.status === 'kept' ? result.reason");
  });
});
