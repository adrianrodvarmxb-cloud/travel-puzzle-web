import { describe, expect, it, vi } from "vitest";
import { syncToursFromAPI } from "./tour-sync";

describe("REQ-11009: el sync legado está apagado", () => {
  it("REQ-11009: sin LEGACY_SYNC_ENABLED=\"true\" no corre ni llama a nadie", async () => {
    vi.stubEnv("LEGACY_SYNC_ENABLED", "");
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    const r = await syncToursFromAPI(1);
    expect(r.success).toBe(false);
    expect(r.error).toMatch(/LEGACY_SYNC_ENABLED/);
    expect(f).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
});
