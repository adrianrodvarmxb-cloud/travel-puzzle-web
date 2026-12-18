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

  it("REQ-10989: isolate nuevo con la carga en curso: 20 visitantes que vencen el tope leen la copia vencida de L2 UNA sola vez y comparten el mismo objeto (una sola copia en memoria)", async () => {
    const l2 = memL2();
    let now = 0;
    await createSharedCache({ l2, now: () => now }).get("k", policy, async () => ({ v: "vieja" }));
    const get = vi.spyOn(l2, "get");
    now = 61_000; // vencida (ttl 60 s) pero dentro de staleSec
    // Isolate recién nacido tras publicar: sin L1; una petición ya arma el árbol (11–18 s de D1).
    // Topes de espera reales pero cortos (2 ms): la búsqueda de la copia vencida en L2 tarda menos que el tope.
    const delay = () => new Promise<void>((r) => setTimeout(r, 2));
    const c = createSharedCache({ l2, now: () => now, waitMs: 1500, maxWaitMs: 20_000, delay });
    const slow = slowLoad({ v: "nueva" });
    const p0 = c.get("k", policy, slow.load);
    get.mockClear(); // la lectura de L2 de esa carga no cuenta
    const others = vi.fn(async () => ({ v: "otra" }));
    const served = await Promise.all(Array.from({ length: 20 }, () => c.get("k", policy, others)));
    expect(others).not.toHaveBeenCalled();
    expect(served.every((x) => x.v === "vieja")).toBe(true);
    expect(get).toHaveBeenCalledTimes(1);
    expect(new Set(served).size).toBe(1);
    // La copia queda en L1: el siguiente visitante que venza el tope tampoco vuelve a L2.
    expect(await c.get("k", policy, others)).toBe(served[0]);
    expect(get).toHaveBeenCalledTimes(1);
    slow.done();
    expect(await p0).toEqual({ v: "nueva" });
  });

  it("REQ-10989: versión nueva en curso en un isolate nuevo: la copia de la versión anterior (previousKeys) se lee de L2 y se parsea una sola vez", async () => {
    const l2 = memL2();
    let now = 0;
    await createSharedCache({ l2, now: () => now }).get("destinos?v=9", policy, async () => ({ v: 9 }));
    const get = vi.spyOn(l2, "get");
    now = 1000;
    const delay = () => new Promise<void>((r) => setTimeout(r, 2));
    const c = createSharedCache({ l2, now: () => now, waitMs: 1500, delay });
    const slow = slowLoad({ v: 10 });
    const p0 = c.get("destinos?v=10", policy, slow.load);
    get.mockClear();
    const others = vi.fn(async () => ({ v: -1 }));
    const opts = { previousKeys: ["destinos?v=9"] };
    const served = await Promise.all(Array.from({ length: 20 }, () => c.get("destinos?v=10", policy, others, opts)));
    expect(others).not.toHaveBeenCalled();
    expect(served.every((x) => x.v === 9)).toBe(true);
    expect(new Set(served).size).toBe(1);
    // La versión anterior se lee y parsea una sola vez (queda en L1); la llave nueva no tiene copia y su búsqueda en L2 es un fallo barato.
    expect(get.mock.calls.filter(([k]) => k === "destinos?v=9")).toHaveLength(1);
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

describe("INC-032: tope de L1 por familia de llave (REQ-10994)", () => {
  const policy = { ttlSec: 60, staleSec: 600 };
  const k = (language: string) => cacheKey("catalog", { language, v: 7 });

  it("REQ-10994: con tope 1 para «catalog», el isolate guarda UN solo índice del catálogo: al cargar otro idioma, el anterior sale de L1", async () => {
    const l2 = memL2();
    const c = createSharedCache({ l2, now: () => 0, l1Limits: { catalog: 1 } });
    const loads: string[] = [];
    const load = (language: string) => async () => { loads.push(language); return { language }; };
    await c.get(k("es"), policy, load("es"));
    await c.get(k("en"), policy, load("en"));
    // «es» ya no está en L1: se vuelve a tomar de L2 (sin tocar la base) y entonces sale «en».
    const get = vi.spyOn(l2, "get");
    expect(await c.get(k("es"), policy, load("es"))).toEqual({ language: "es" });
    expect(get).toHaveBeenCalledTimes(1);
    expect(loads).toEqual(["es", "en"]);
    expect(await c.get(k("en"), policy, load("en"))).toEqual({ language: "en" });
    expect(get).toHaveBeenCalledTimes(2);
    expect(loads).toEqual(["es", "en"]);
  });

  it("REQ-10994: el tope es por familia (el prefijo antes de «?»): las llaves de otras familias no cuentan ni se desalojan", async () => {
    const l2 = memL2();
    const c = createSharedCache({ l2, now: () => 0, l1Limits: { catalog: 1 } });
    const get = vi.spyOn(l2, "get");
    await c.get(cacheKey("tour", { tourId: 1 }), policy, async () => ({ id: 1 }));
    await c.get(cacheKey("tour", { tourId: 2 }), policy, async () => ({ id: 2 }));
    await c.get(k("es"), policy, async () => ({ language: "es" }));
    await c.get(k("en"), policy, async () => ({ language: "en" }));
    get.mockClear();
    // Los dos tours siguen en L1 (sin tope) y «en» también: ninguno vuelve a L2.
    await c.get(cacheKey("tour", { tourId: 1 }), policy, async () => ({ id: 9 }));
    await c.get(cacheKey("tour", { tourId: 2 }), policy, async () => ({ id: 9 }));
    await c.get(k("en"), policy, async () => ({ language: "x" }));
    expect(get).not.toHaveBeenCalled();
  });

  it("REQ-10994: con tope 2 sale el índice menos usado (LRU), no el más viejo por fecha", async () => {
    const l2 = memL2();
    let now = 0;
    const c = createSharedCache({ l2, now: () => now, l1Limits: { catalog: 2 } });
    await c.get(k("es"), policy, async () => ({ language: "es" }));
    now = 1_000;
    await c.get(k("en"), policy, async () => ({ language: "en" }));
    now = 2_000;
    await c.get(k("es"), policy, async () => ({ language: "no" })); // «es» se usó más recientemente que «en»
    now = 3_000;
    await c.get(k("pt"), policy, async () => ({ language: "pt" })); // desaloja «en»
    const get = vi.spyOn(l2, "get");
    await c.get(k("es"), policy, async () => ({ language: "no" }));
    await c.get(k("pt"), policy, async () => ({ language: "no" }));
    expect(get).not.toHaveBeenCalled();
    await c.get(k("en"), policy, async () => ({ language: "no" }));
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("REQ-10994: la copia vencida que se parsea de L2 (REQ-10989) también respeta el tope: nunca dos índices del catálogo por isolate", async () => {
    const l2 = memL2();
    let now = 0;
    const warm = createSharedCache({ l2, now: () => now });
    await warm.get(k("es"), policy, async () => ({ language: "es" }));
    await warm.get(k("en"), policy, async () => ({ language: "en" }));
    now = 61_000; // vencidas (ttl 60 s) pero dentro de staleSec
    const delay = () => new Promise<void>((r) => setTimeout(r, 2));
    const c = createSharedCache({ l2, now: () => now, waitMs: 1500, maxWaitMs: 20_000, delay, l1Limits: { catalog: 1 } });
    const hang = new Promise<never>(() => {});
    const pEs = c.get(k("es"), policy, () => hang); // carga en curso de «es»
    const pEn = c.get(k("en"), policy, () => hang); // carga en curso de «en»
    // Dos visitantes vencen el tope corto y reciben la copia vencida de cada idioma.
    expect(await c.get(k("es"), policy, async () => ({ language: "no" }))).toEqual({ language: "es" });
    expect(await c.get(k("en"), policy, async () => ({ language: "no" }))).toEqual({ language: "en" });
    // Solo el último parseado queda en L1: el otro vuelve a L2 (una lectura más), no se acumulan.
    const get = vi.spyOn(l2, "get");
    expect(await c.get(k("es"), policy, async () => ({ language: "no" }))).toEqual({ language: "es" });
    expect(get).toHaveBeenCalledTimes(1);
    void pEs; void pEn;
  });

  it("REQ-10994: sin l1Limits todo sigue igual (sin tope: varios idiomas conviven en L1)", async () => {
    const l2 = memL2();
    const c = createSharedCache({ l2, now: () => 0 });
    await c.get(k("es"), policy, async () => ({ language: "es" }));
    await c.get(k("en"), policy, async () => ({ language: "en" }));
    const get = vi.spyOn(l2, "get");
    await c.get(k("es"), policy, async () => ({ language: "no" }));
    await c.get(k("en"), policy, async () => ({ language: "no" }));
    expect(get).not.toHaveBeenCalled();
  });
});

// REQ-10987 (18-12-2026): candado global (L2.lease) para que solo un isolate rearme de D1 una llave pesada.
describe("REQ-10987: candado global de recarga", () => {
  const policy = { ttlSec: 60, staleSec: 600 };
  function leasedL2(held: boolean) {
    const l2 = memL2() as ReturnType<typeof memL2> & { lease: (k: string, s: number) => Promise<boolean> };
    l2.lease = vi.fn(async () => !held);
    return l2;
  }

  it("REQ-10987: con el candado en manos de otro isolate, la recarga en segundo plano no toca D1 y se sigue sirviendo la copia", async () => {
    const l2 = leasedL2(true);
    l2.data.set("catalog?language=es", { at: 0, body: JSON.stringify({ v: "vieja" }) });
    let now = 120_000; // vencida (ttl 60 s) pero dentro de staleSec
    const jobs: Promise<unknown>[] = [];
    const c = createSharedCache({ l2, now: () => now });
    const load = vi.fn(async () => ({ v: "nueva" }));
    expect(await c.get("catalog?language=es", policy, load, { swr: true, background: (j) => { jobs.push(j); } })).toEqual({ v: "vieja" });
    await Promise.all(jobs);
    expect(load).not.toHaveBeenCalled();
    expect(l2.lease).toHaveBeenCalledWith("catalog?language=es", expect.any(Number));
  });

  it("REQ-10987: con el candado libre, la recarga en segundo plano sí corre y guarda la nueva", async () => {
    const l2 = leasedL2(false);
    l2.data.set("catalog?language=es", { at: 0, body: JSON.stringify({ v: "vieja" }) });
    const jobs: Promise<unknown>[] = [];
    const c = createSharedCache({ l2, now: () => 120_000 });
    const load = vi.fn(async () => ({ v: "nueva" }));
    await c.get("catalog?language=es", policy, load, { swr: true, background: (j) => { jobs.push(j); } });
    await Promise.all(jobs);
    expect(load).toHaveBeenCalledTimes(1);
    expect(JSON.parse(l2.data.get("catalog?language=es")!.body)).toEqual({ v: "nueva" });
  });

  it("REQ-10987: sin copia y con el candado en manos de otro, espera a que el otro deje la nueva en L2 y no carga D1", async () => {
    const l2 = leasedL2(true);
    let now = 0;
    let waits = 0;
    const delay = vi.fn(async () => {
      waits++; now += 1500;
      if (waits === 2) l2.data.set("destinos?v=11", { at: now, body: JSON.stringify({ arbol: 1 }) }); // el otro isolate terminó
    });
    const c = createSharedCache({ l2, now: () => now, delay, maxWaitMs: 20_000 });
    const load = vi.fn(async () => ({ arbol: 2 }));
    expect(await c.get("destinos?v=11", policy, load)).toEqual({ arbol: 1 });
    expect(load).not.toHaveBeenCalled();
  });

  it("REQ-10987: sin copia y con el candado tomado, pasado el tope largo carga él mismo (una promesa ajena colgada no detiene al sitio)", async () => {
    const l2 = leasedL2(true);
    let now = 0;
    const delay = vi.fn(async (ms: number) => { now += ms; });
    const c = createSharedCache({ l2, now: () => now, delay, waitMs: 1500, maxWaitMs: 6_000 });
    const load = vi.fn(async () => ({ arbol: 2 }));
    expect(await c.get("destinos?v=11", policy, load)).toEqual({ arbol: 2 });
    expect(load).toHaveBeenCalledTimes(1);
    expect(now).toBeGreaterThanOrEqual(6_000);
  });

  it("REQ-10987: sin `lease` en L2 todo sigue como antes", async () => {
    const c = createSharedCache({ l2: memL2(), now: () => 0 });
    const load = vi.fn(async () => ({ v: 1 }));
    expect(await c.get("catalog?language=es", policy, load)).toEqual({ v: 1 });
    expect(load).toHaveBeenCalledTimes(1);
  });
});
