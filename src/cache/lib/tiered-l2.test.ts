import { describe, it, expect, vi } from "vitest";
import { createTieredL2, KV_FAMILIES, type KvLike } from "./tiered-l2";
import type { L2Store } from "./shared-cache";

function mem(): L2Store & { data: Map<string, { at: number; body: string }>; puts: number[] } {
  const data = new Map<string, { at: number; body: string }>(); const puts: number[] = [];
  return { data, puts, get: async (k) => data.get(k) ?? null, put: async (k, v, s) => { data.set(k, v); puts.push(s); } };
}
function kv(): KvLike & { data: Map<string, string>; ttls: number[] } {
  const data = new Map<string, string>(); const ttls: number[] = [];
  return { data, ttls, get: async (k) => data.get(k) ?? null, put: async (k, v, o) => { data.set(k, v); ttls.push(o.expirationTtl); } };
}

describe("REQ-11002: caché L2 en dos niveles (Cache API local + KV global)", () => {
  it("REQ-11002: las familias pesadas van a KV (gate A: solo datos pesados)", () => {
    expect(KV_FAMILIES).toEqual(["catalog", "destinos", "home", "homeCarouselOrder", "homeCarouselPage", "catalogTotal"]); // REQ-11249
  });
  it("REQ-11002: sin copia local, la de KV se devuelve y llena la local", async () => {
    const local = mem(), global = kv();
    global.data.set("catalog?language=es", JSON.stringify({ at: 5, body: "{}" }));
    const l2 = createTieredL2({ local, global });
    expect(await l2.get("catalog?language=es")).toEqual({ at: 5, body: "{}" });
    expect(local.data.get("catalog?language=es")).toEqual({ at: 5, body: "{}" });
  });
  it("REQ-11002: sin copia en ninguno, null", async () => {
    expect(await createTieredL2({ local: mem(), global: kv() }).get("catalog?language=en")).toBeNull();
  });
  it("REQ-11002: guardar escribe en los dos, con TTL de KV de al menos 60 s", async () => {
    const local = mem(), global = kv();
    const l2 = createTieredL2({ local, global });
    await l2.put("destinos?x=1", { at: 1, body: "b" }, 30);
    expect(local.data.has("destinos?x=1")).toBe(true);
    expect(JSON.parse(global.data.get("destinos?x=1")!)).toEqual({ at: 1, body: "b" });
    expect(global.ttls).toEqual([60]);
  });
  it("REQ-11002: una familia que no es pesada no toca KV", async () => {
    const local = mem(), global = kv();
    const l2 = createTieredL2({ local, global });
    await l2.put("tour?id=1", { at: 1, body: "b" }, 600);
    expect(await l2.get("tour?id=2")).toBeNull();
    expect(global.data.size).toBe(0);
  });
  it("REQ-11002: si KV falla, la petición sigue (se registra) y la local responde", async () => {
    const local = mem(); const onError = vi.fn();
    const global: KvLike = { get: async () => { throw new Error("kv caído"); }, put: async () => { throw new Error("kv caído"); } };
    const l2 = createTieredL2({ local, global, onError });
    expect(await l2.get("catalog?language=es")).toBeNull();
    await l2.put("catalog?language=es", { at: 1, body: "b" }, 600);
    expect(local.data.has("catalog?language=es")).toBe(true);
    expect(onError).toHaveBeenCalledTimes(2);
  });
  it("REQ-11002: sin binding de KV se comporta exactamente como hoy (solo local)", async () => {
    const local = mem();
    const l2 = createTieredL2({ local, global: null });
    await l2.put("catalog?language=es", { at: 1, body: "b" }, 600);
    expect(await l2.get("catalog?language=es")).toEqual({ at: 1, body: "b" });
  });
  it("REQ-11002: una llave de más de 480 bytes no va a KV (límite de 512)", async () => {
    const local = mem(), global = kv();
    await createTieredL2({ local, global }).put("catalog?" + "x".repeat(500), { at: 1, body: "b" }, 600);
    expect(global.data.size).toBe(0);
  });
});
