// REQ-3329: en «preview» no hay plan guardado y se arma al vuelo. npx vitest run src/app/api/bigbus/opciones/route.test.ts
import { afterEach, describe, expect, it, vi } from "vitest";

const getProducts = vi.fn(async () => ({ items: [], raw: [], discarded: 0 }));
const save = vi.fn();
vi.mock("@/octo/deps", () => ({
  BIGBUS_CITY_REFS: ["EDI"],
  BIGBUS_CITY_KEYWORDS: {},
  octoApiFromEnv: () => ({ getProducts }),
  planStoreFromEnv: () => ({ load: async () => null, save }),
}));
const { GET } = await import("./route");

const pedir = () => GET(new Request("https://x.workers.dev/api/bigbus/opciones?ref=EDI"));

describe("REQ-3329: opciones de Big Bus en «preview»", () => {
  afterEach(() => { vi.unstubAllEnvs(); getProducts.mockClear(); });
  it("REQ-3329: sin plan guardado lee la API y no escribe nada", async () => {
    vi.stubEnv("BIGBUS_OCTO_ENABLED", "preview");
    await pedir();
    expect(getProducts).toHaveBeenCalledOnce();
    expect(save).not.toHaveBeenCalled();
  });
  it("REQ-3329: encendida del todo no lee el catálogo en vivo", async () => {
    vi.stubEnv("BIGBUS_OCTO_ENABLED", "true");
    await pedir();
    expect(getProducts).not.toHaveBeenCalled();
  });
});
