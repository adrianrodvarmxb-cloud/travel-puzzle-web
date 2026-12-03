import { describe, it, expect, vi } from "vitest";
import { createSharedCache, cacheKey, type L2Store } from "./shared-cache";

function memL2(): L2Store & { data: Map<string, { at: number; body: string }> } {
  const data = new Map<string, { at: number; body: string }>();
  return {
    data,
    async get(k) { return data.get(k) ?? null; },
    async put(k, v) { data.set(k, v); },
  };
}

describe("INC-003: caché compartida (REQ-032)", () => {
  it("REQ-032: la llave es estable aunque cambie el orden de los campos y omite vacíos", () => {
    expect(cacheKey("tours", { b: 1, a: "x", c: undefined })).toBe(cacheKey("tours", { a: "x", b: 1 }));
    expect(cacheKey("tours", { a: 1 })).not.toBe(cacheKey("tours", { a: 2 }));
  });

  it("REQ-032: peticiones simultáneas comparten UNA sola consulta (single-flight)", async () => {
    let now = 0;
    const c = createSharedCache({ l2: memL2(), now: () => now });
    let calls = 0;
    const load = async () => { calls++; await new Promise((r) => setTimeout(r, 10)); return { n: 1 }; };
    const all = await Promise.all(Array.from({ length: 50 }, () => c.get("k", { ttlSec: 60, staleSec: 600 }, load)));
    expect(calls).toBe(1);
    expect(all.every((x) => x.n === 1)).toBe(true);
  });

  it("REQ-032: un isolate nuevo lee de la caché compartida sin tocar la base", async () => {
    const l2 = memL2();
    let now = 0;
    await createSharedCache({ l2, now: () => now }).get("k", { ttlSec: 60, staleSec: 600 }, async () => ({ v: "a" }));
    now = 30_000;
    const load = vi.fn(async () => ({ v: "b" }));
    expect(await createSharedCache({ l2, now: () => now }).get("k", { ttlSec: 60, staleSec: 600 }, load)).toEqual({ v: "a" });
    expect(load).not.toHaveBeenCalled();
  });

  it("REQ-032: al vencer recarga; si la base falla, sirve la última copia buena (stale-if-error)", async () => {
    const l2 = memL2();
    let now = 0;
    const c = createSharedCache({ l2, now: () => now });
    await c.get("k", { ttlSec: 60, staleSec: 600 }, async () => ({ v: 1 }));
    now = 61_000;
    expect(await c.get("k", { ttlSec: 60, staleSec: 600 }, async () => ({ v: 2 }))).toEqual({ v: 2 });
    now = 200_000;
    expect(await c.get("k", { ttlSec: 60, staleSec: 600 }, async () => { throw new Error("D1 DB is overloaded"); })).toEqual({ v: 2 });
    now = 61_000 + 660_000 + 1; // ttl 60 s + stale 600 s
    await expect(c.get("k", { ttlSec: 60, staleSec: 600 }, async () => { throw new Error("D1 DB is overloaded"); })).rejects.toThrow("overloaded");
  });

  it("REQ-032: si la caché compartida falla, la página sigue con la base", async () => {
    const l2: L2Store = { get: async () => { throw new Error("cache down"); }, put: async () => { throw new Error("cache down"); } };
    const c = createSharedCache({ l2, now: () => 0 });
    expect(await c.get("k", { ttlSec: 60, staleSec: 600 }, async () => ({ ok: true }))).toEqual({ ok: true });
  });
});

describe("INC-003: promesas entre peticiones (REQ-036)", () => {
  it("REQ-036: si la consulta de otra petición nunca termina, el visitante hace la suya tras el tope", async () => {
    let now = 0;
    const c = createSharedCache({ l2: memL2(), now: () => now, waitMs: 1500, delay: async () => {} });
    void c.get("k", { ttlSec: 60, staleSec: 600 }, () => new Promise(() => {})); // colgada (petición cancelada)
    const own = vi.fn(async () => ({ v: "propia" }));
    expect(await c.get("k", { ttlSec: 60, staleSec: 600 }, own)).toEqual({ v: "propia" });
    expect(own).toHaveBeenCalledTimes(1);
  });

  it("REQ-10987 (reemplaza a REQ-036): una consulta en curso más vieja que el tope corto se sigue esperando hasta el tope largo; pasado ese, el visitante hace la suya", async () => {
    let now = 0;
    const delay = vi.fn(async () => {});
    const c = createSharedCache({ l2: memL2(), now: () => now, waitMs: 1500, maxWaitMs: 20_000, delay });
    void c.get("k", { ttlSec: 60, staleSec: 600 }, () => new Promise(() => {}));
    now = 2000;
    const own = vi.fn(async () => 7);
    expect(await c.get("k", { ttlSec: 60, staleSec: 600 }, own)).toBe(7);
    expect(delay).toHaveBeenCalled(); // sí esperó (el tope largo), no se lanzó de inmediato
    expect(own).toHaveBeenCalledTimes(1);
  });
});

describe("INC-030: estampida tras el tope de espera (REQ-10987)", () => {
  const policy = { ttlSec: 60, staleSec: 600 };
  /** Una carga lenta de D1 (11–18 s): se resuelve solo cuando el test lo decide. */
  function slowLoad<T>(value: T) {
    let done!: () => void;
    const gate = new Promise<void>((r) => { done = r; });
    const load = vi.fn(async () => { await gate; return value; });
    return { load, done: () => done() };
  }

  it("REQ-10987: con una carga en curso de la misma llave, 50 visitantes que vencen el tope NO lanzan 50 cargas: siguen esperando la misma y reciben su valor", async () => {
    let now = 0;
    const delays: number[] = [];
    // El tope corto vence de inmediato; el largo nunca (la carga termina antes).
    const delay = vi.fn((ms: number) => { delays.push(ms); return ms <= 1500 ? Promise.resolve() : new Promise<void>(() => {}); });
    const c = createSharedCache({ l2: memL2(), now: () => now, waitMs: 1500, maxWaitMs: 20_000, delay });
    const first = slowLoad({ v: "árbol" });
    const p0 = c.get("k", policy, first.load);
    now = 1600; // la carga empezó hace más de 1.5 s
    const others = vi.fn(async () => ({ v: "otra" }));
    const rest = Array.from({ length: 50 }, () => c.get("k", policy, others));
    await new Promise((r) => setTimeout(r, 5));
    expect(others).not.toHaveBeenCalled();
    first.done();
    const all = await Promise.all([p0, ...rest]);
    expect(first.load).toHaveBeenCalledTimes(1);
    expect(others).not.toHaveBeenCalled();
    expect(all.every((x) => x.v === "árbol")).toBe(true);
    expect(delays.some((ms) => ms > 1500)).toBe(true);
  });

  it("REQ-10987: si vence el tope corto y hay copia vencida (L1, L2 o versión anterior) dentro de staleSec, se sirve esa copia sin lanzar otra carga", async () => {
    const l2 = memL2();
    let now = 0;
    const log = vi.fn();
    const c = createSharedCache({ l2, now: () => now, waitMs: 1500, delay: async () => {}, onError: log });
    await c.get("k", policy, async () => ({ v: "vieja" }));
    now = 61_000; // vencida (ttl 60 s) pero dentro de staleSec
    const slow = slowLoad({ v: "nueva" });
    const p0 = c.get("k", policy, slow.load);
    const others = vi.fn(async () => ({ v: "otra" }));
    expect(await c.get("k", policy, others)).toEqual({ v: "vieja" });
    expect(others).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith("inflight-timeout", "k");
    expect(log).toHaveBeenCalledWith("inflight-stale-served", "k");
    slow.done();
    expect(await p0).toEqual({ v: "nueva" });
    // Isolate nuevo: sin L1, la copia vencida de L2 también sirve mientras otro la renueva.
    const c2 = createSharedCache({ l2, now: () => now + 61_000, waitMs: 1500, delay: async () => {} });
    const slow2 = slowLoad({ v: "nueva2" });
    void c2.get("k", policy, slow2.load);
    expect(await c2.get("k", policy, others)).toEqual({ v: "nueva" });
    expect(others).not.toHaveBeenCalled();
    slow2.done();
  });

  it("REQ-10987: llave de versión nueva en curso: tras el tope corto se sirve la copia de la versión anterior (previousKeys), sin otra carga", async () => {
    const l2 = memL2();
    let now = 0;
    const c = createSharedCache({ l2, now: () => now, waitMs: 1500, delay: async () => {} });
    await c.get("destinos?v=9", policy, async () => ({ v: 9 }));
    now = 1000;
    const slow = slowLoad({ v: 10 });
    const p0 = c.get("destinos?v=10", policy, slow.load);
    const others = vi.fn(async () => ({ v: -1 }));
    expect(await c.get("destinos?v=10", policy, others, { previousKeys: ["destinos?v=9"] })).toEqual({ v: 9 });
    expect(others).not.toHaveBeenCalled();
    slow.done();
    expect(await p0).toEqual({ v: 10 });
  });

  it("REQ-10987: sin copia y con la carga en curso colgada más allá del tope largo, el visitante hace la suya (y solo una)", async () => {
    let now = 0;
    const c = createSharedCache({ l2: memL2(), now: () => now, waitMs: 1500, maxWaitMs: 20_000, delay: async () => {} });
    void c.get("k", policy, () => new Promise(() => {}));
    now = 21_000;
    const own = vi.fn(async () => ({ v: "propia" }));
    expect(await c.get("k", policy, own)).toEqual({ v: "propia" });
    expect(own).toHaveBeenCalledTimes(1);
  });
});
