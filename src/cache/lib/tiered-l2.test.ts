import { describe, it, expect, vi } from "vitest";
import { createTieredL2, KV_FAMILIES, encodeKv, decodeKv, type KvLike } from "./tiered-l2";
import { createSharedCache, type L2Store } from "./shared-cache";

function mem(): L2Store & { data: Map<string, { at: number; body: string }>; puts: number[] } {
  const data = new Map<string, { at: number; body: string }>(); const puts: number[] = [];
  return { data, puts, get: async (k) => data.get(k) ?? null, put: async (k, v, s) => { data.set(k, v); puts.push(s); } };
}
function kv(): KvLike & { data: Map<string, string>; ttls: number[] } {
  const data = new Map<string, string>(); const ttls: number[] = [];
  return { data, ttls, get: async (k) => data.get(k) ?? null, put: async (k, v, o) => { data.set(k, v); ttls.push(o.expirationTtl); } };
}

describe("REQ-11002: caché L2 en dos niveles (Cache API local + KV global)", () => {
  it("REQ-11002: las familias pesadas van a KV (gate A) y las listas largas de armar también (REQ-11454)", () => {
    expect(KV_FAMILIES).toEqual(["catalog", "destinos", "home", "homeCarouselOrder", "homeCarouselPage", "catalogTotal", "homeTourCandidates", "homeStats", "homeGeo", "tours-metadata", "countries", "tripCardSources", "fichaOtros", "agenteTours",
      "providerCities", "ciudadesDeViaje", "viajes-sitemap", "countryCodes",
      "traduccionesPendientes", "tablaPractica", "viajesPublicados", "descripcionesPendientes", "descripcionesLargasPendientes", "tablaDescripciones", "reviewsStale"]); // REQ-11249; REQ-11412; REQ-11454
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
    expect(global.data.get("destinos?x=1")).toBe("tp1:1\nb"); // REQ-11298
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

describe("REQ-11454: la copia local de una familia de KV no tapa la de KV (rearmados por centro de datos)", () => {
  it("REQ-11454: quien rearma guarda la copia local solo 5 min, como al llenarla desde KV; KV conserva su TTL", async () => {
    const local = mem(), global = kv();
    await createTieredL2({ local, global }).put("catalog?language=es", { at: 1, body: "b" }, 3 * 3600 + 86400);
    expect(local.puts).toEqual([300]);
    expect(global.ttls).toEqual([3 * 3600 + 86400]);
  });
  it("REQ-11454: pasados esos 5 min, el centro de datos lee la copia más nueva que otro dejó en KV", async () => {
    const local = mem(), global = kv();
    const l2 = createTieredL2({ local, global });
    await l2.put("catalog?language=es", { at: 1, body: "vieja" }, 3 * 3600 + 86400);
    local.data.clear(); // la Cache API la sacó al vencer sus 5 min
    global.data.set("catalog?language=es", encodeKv({ at: 2, body: "nueva" })); // la armó otro centro de datos
    expect(await l2.get("catalog?language=es")).toEqual({ at: 2, body: "nueva" });
  });
  it("REQ-11454: una familia ligera (sin KV) conserva su vigencia local completa", async () => {
    const local = mem();
    await createTieredL2({ local, global: kv() }).put("tour?id=1", { at: 1, body: "b" }, 600);
    expect(local.puts).toEqual([600]);
  });
});

describe("REQ-11298: KV sin doble JSON (memoria de /tours?search)", () => {
  it("REQ-11298: ida y vuelta conserva at y body", () => {
    const body = JSON.stringify({ a: "x\"y\n", b: [1, 2] });
    expect(decodeKv(encodeKv({ at: 123, body }))).toEqual({ at: 123, body });
  });
  it("REQ-11298: el valor no escapa el cuerpo (solo un prefijo corto)", () => {
    const body = JSON.stringify({ t: "\"".repeat(1000) });
    const raw = encodeKv({ at: 1, body });
    expect(raw.length).toBe(body.length + "tp1:1\n".length);
  });
  it("REQ-11298: lee el formato anterior (JSON) sin romper", () => {
    expect(decodeKv(JSON.stringify({ at: 5, body: "{}" }))).toEqual({ at: 5, body: "{}" });
  });
  it("REQ-11298: un valor raro devuelve null (se recalcula)", () => {
    expect(decodeKv("tp1:abc\nx")).toBeNull();
    expect(decodeKv("tp1:5")).toBeNull();
    expect(decodeKv(JSON.stringify({ at: "x" }))).toBeNull();
  });
  it("REQ-11298: un valor de KV ilegible no tumba la petición", async () => {
    const local = mem(), global = kv();
    global.data.set("catalog?language=es", "basura{");
    expect(await createTieredL2({ local, global, onError: () => {} } as never).get("catalog?language=es")).toBeNull();
  });
});

// REQ-10987 (17-12-2026, deploy 50145104415: «D1 DB is overloaded»; candado aprobado por el PO el 18-12): un candado
// global en KV para las llaves pesadas, para que solo UN isolate en el mundo rearme de D1 el índice del catálogo o el
// árbol de destinos a la vez; los demás sirven la copia que hay o esperan la nueva.
describe("REQ-10987: candado global en KV para las llaves pesadas", () => {
  it("REQ-10987: el primero que pide el candado de «catalog» lo obtiene; el segundo no", async () => {
    const global = kv();
    const l2 = createTieredL2({ local: mem(), global });
    expect(await l2.lease!("catalog?language=es&v=7", 60)).toBe(true);
    expect(await l2.lease!("catalog?language=es&v=7", 60)).toBe(false);
    expect(await l2.lease!("catalog?language=en&v=7", 60)).toBe(true); // otra llave, otro candado
    expect(global.ttls.every((t) => t >= 60)).toBe(true);
  });
  it("REQ-10987: «destinos» también lleva candado; una familia ligera no (siempre puede cargar)", async () => {
    const l2 = createTieredL2({ local: mem(), global: kv() });
    expect(await l2.lease!("destinos?own=true&v=11", 60)).toBe(true);
    expect(await l2.lease!("destinos?own=true&v=11", 60)).toBe(false);
    expect(await l2.lease!("home?lang=es", 60)).toBe(true);
    expect(await l2.lease!("home?lang=es", 60)).toBe(true);
  });
  it("REQ-10987: si KV falla o no hay KV, el candado no bloquea (la página sigue)", async () => {
    const broken: KvLike = { get: async () => { throw new Error("kv caída"); }, put: async () => { throw new Error("kv caída"); } };
    const onError = vi.fn();
    expect(await createTieredL2({ local: mem(), global: broken, onError }).lease!("catalog?language=es", 60)).toBe(true);
    expect(onError).toHaveBeenCalled();
    expect(await createTieredL2({ local: mem(), global: null }).lease!("catalog?language=es", 60)).toBe(true);
  });
  // REQ-11454 (reporte de D1 del 20-12-2026, run 50585884965): las candidatas del inicio (77,254 filas por armado) se
  // rearmaban 56 veces al día: sin candado, al vencer las rearma cada centro de datos.
  it("REQ-11454: un centro de datos con la copia local vieja toma la que otro acaba de guardar en KV y no vuelve a leer D1", async () => {
    const T = 1_000_000_000_000, global = kv();
    let now = T, loads = 0;
    const load = async () => { loads++; return { at: now }; };
    const policy = { ttlSec: 3600, staleSec: 3600 };
    const colo = () => {
      const bg: Promise<unknown>[] = [];
      const c = createSharedCache({ l2: createTieredL2({ local: mem(), global }), now: () => now });
      return { get: () => c.get("destinos?v=1", policy, load, { swr: true, background: (p) => bg.push(p) }), done: () => Promise.all(bg) };
    };
    const a = colo(), b = colo();
    await a.get(); await b.get();
    expect(loads).toBe(1);
    now = T + 3601_000; // vence en los dos
    global.data.delete("lease:destinos?v=1"); // el candado dura 60 s
    await a.get(); await a.done();
    expect(loads).toBe(2);
    global.data.delete("lease:destinos?v=1");
    now += 90_000; // pasó el minuto del candado
    expect(await b.get()).toEqual({ at: T }); // su copia vencida, sin esperar
    await b.done();
    expect(loads).toBe(2);
    expect(await b.get()).toEqual({ at: T + 3601_000 });
  });
  it("REQ-11454: candidatas, cifras y geo del inicio llevan candado global", async () => {
    const l2 = createTieredL2({ local: mem(), global: kv() });
    for (const k of ["homeTourCandidates?includePaid=true&tax=true&v=1", "homeStats?v=1", "homeGeo?part=hero&v=1"]) {
      expect(await l2.lease!(k, 60)).toBe(true);
      expect(await l2.lease!(k, 60)).toBe(false);
    }
  });
});
