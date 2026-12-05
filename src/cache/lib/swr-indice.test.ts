import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createSharedCache, type L2Store } from "./shared-cache";

// REQ-11076 (INC-032): el índice del catálogo (REQ-035, ~12 MB de JSON en L2 y 11–18 s de D1 en frío) no se vuelve a
// cargar de D1 en la respuesta: vencido pero dentro de `staleSec`, se sirve la copia (L1 o L2) y se rearma en segundo
// plano (waitUntil), como ya hace REQ-1359 con la versión anterior. Y en un isolate solo corre UNA reconstrucción en
// segundo plano a la vez: la del índice no se encima con la del árbol de destinos (las dos juntas pasaban de 128 MB:
// `exceededMemory` en el primer `/tours` tras promover, evidencias 13, 15 y 16 de INC-032).
function memL2(): L2Store & { data: Map<string, { at: number; body: string }>; reads: number } {
  const data = new Map<string, { at: number; body: string }>();
  const l2 = { data, reads: 0, async get(k: string) { l2.reads++; return data.get(k) ?? null; }, async put(k: string, v: { at: number; body: string }) { data.set(k, v); } };
  return l2;
}
const POLICY = { ttlSec: 1800, staleSec: 86400 }; // la del índice del catálogo (snapshot.ts)
const SLOW_MS = 200; // la carga de D1 «en frío», a escala
const slow = (counter: { n: number }, value: unknown) => async () => { counter.n++; await new Promise((r) => setTimeout(r, SLOW_MS)); return value; };

describe("INC-032: índice del catálogo con stale-while-revalidate (REQ-11076)", () => {
  it("REQ-11076: vencido pero dentro de staleSec, se sirve la copia de L2 al instante y la nueva se arma en segundo plano", async () => {
    let now = 10_000_000;
    const l2 = memL2();
    l2.data.set("catalog?language=es&v=7", { at: now - 3600_000, body: JSON.stringify({ v: "vieja" }) }); // 1 h: vencida (ttl 30 min), dentro de 1 día
    const c = createSharedCache({ l2, now: () => now });
    const bg: Promise<unknown>[] = [];
    const loads = { n: 0 };
    const t0 = performance.now();
    const first = await c.get("catalog?language=es&v=7", POLICY, slow(loads, { v: "nueva" }), { swr: true, background: (p) => bg.push(p) });
    expect(performance.now() - t0).toBeLessThan(SLOW_MS / 2);
    expect(first).toEqual({ v: "vieja" });
    expect(loads.n).toBe(1); // la reconstrucción ya arrancó, en segundo plano
    expect(bg).toHaveLength(1);
    await Promise.all(bg);
    expect(JSON.parse(l2.data.get("catalog?language=es&v=7")!.body)).toEqual({ v: "nueva" });
    now += 1000;
    expect(await c.get("catalog?language=es&v=7", POLICY, slow(loads, { v: "otra" }), { swr: true, background: (p) => bg.push(p) })).toEqual({ v: "nueva" });
    expect(loads.n).toBe(1); // ya fresca en L1: sin otra carga
  });

  it("REQ-11076: con la copia vencida ya en L1, se sirve esa sin volver a parsear L2 (una sola copia del índice por isolate)", async () => {
    let now = 10_000_000;
    const l2 = memL2();
    const c = createSharedCache({ l2, now: () => now });
    const bg: Promise<unknown>[] = [];
    const loads = { n: 0 };
    const opts = { swr: true, background: (p: Promise<unknown>) => bg.push(p) };
    const a = await c.get("catalog?language=es&v=7", POLICY, slow(loads, { v: 1 }), opts); // primera carga: la hace y la guarda
    await Promise.all(bg);
    expect(a).toEqual({ v: 1 });
    now += 3600_000; // vencida en L1 (y en L2 la misma copia)
    const readsBefore = l2.reads;
    const b = await c.get("catalog?language=es&v=7", POLICY, slow(loads, { v: 2 }), opts);
    expect(b).toBe(a); // el MISMO objeto de L1, no otra copia parseada
    expect(l2.reads - readsBefore).toBeLessThanOrEqual(1); // a lo más la lectura que revisa si otro isolate ya la renovó
    expect(loads.n).toBe(2); // y la reconstrucción arrancó en segundo plano
    await Promise.all(bg);
    now += 1000;
    expect(await c.get("catalog?language=es&v=7", POLICY, slow(loads, { v: 3 }), opts)).toEqual({ v: 2 });
  });

  it("REQ-11076: una sola reconstrucción en segundo plano por isolate: con el árbol de destinos (REQ-1359) en curso, el índice se sirve vencido y su recarga se deja para la siguiente petición", async () => {
    let now = 10_000_000;
    const l2 = memL2();
    l2.data.set("destinos?v=9", { at: now - 60_000, body: JSON.stringify({ arbol: 9 }) });
    l2.data.set("catalog?language=es&v=7", { at: now - 3600_000, body: JSON.stringify({ v: "vieja" }) });
    const c = createSharedCache({ l2, now: () => now });
    const bg: Promise<unknown>[] = [];
    const arbol = { n: 0 }, indice = { n: 0 };
    // /destinos tras promover: llave nueva, copia anterior servida y reconstrucción en segundo plano (REQ-1359)
    expect(await c.get("destinos?v=10", POLICY, slow(arbol, { arbol: 10 }), { previousKeys: ["destinos?v=9"], background: (p) => bg.push(p) })).toEqual({ arbol: 9 });
    expect(arbol.n).toBe(1);
    // /tours segundos después, en el mismo isolate: el índice vencido se sirve, pero NO se encima otra carga de D1
    expect(await c.get("catalog?language=es&v=7", POLICY, slow(indice, { v: "nueva" }), { swr: true, background: (p) => bg.push(p) })).toEqual({ v: "vieja" });
    expect(indice.n).toBe(0);
    expect(bg).toHaveLength(1);
    await Promise.all(bg); // termina el árbol
    now += 1000;
    // la siguiente petición del índice sí arranca su reconstrucción
    expect(await c.get("catalog?language=es&v=7", POLICY, slow(indice, { v: "nueva" }), { swr: true, background: (p) => bg.push(p) })).toEqual({ v: "vieja" });
    expect(indice.n).toBe(1);
    await Promise.all(bg);
    now += 1000;
    expect(await c.get("catalog?language=es&v=7", POLICY, slow(indice, { v: "x" }), { swr: true, background: (p) => bg.push(p) })).toEqual({ v: "nueva" });
    expect(indice.n).toBe(1);
  });

  it("REQ-11076: el tope de una a la vez también frena la de REQ-1359: con el índice rearmándose, la versión nueva del árbol se sirve con la anterior y su reconstrucción espera a la siguiente petición", async () => {
    let now = 10_000_000;
    const l2 = memL2();
    l2.data.set("destinos?v=9", { at: now - 60_000, body: JSON.stringify({ arbol: 9 }) });
    l2.data.set("catalog?language=es&v=7", { at: now - 3600_000, body: JSON.stringify({ v: "vieja" }) });
    const c = createSharedCache({ l2, now: () => now });
    const bg: Promise<unknown>[] = [];
    const arbol = { n: 0 }, indice = { n: 0 };
    expect(await c.get("catalog?language=es&v=7", POLICY, slow(indice, { v: "nueva" }), { swr: true, background: (p) => bg.push(p) })).toEqual({ v: "vieja" });
    expect(indice.n).toBe(1);
    expect(await c.get("destinos?v=10", POLICY, slow(arbol, { arbol: 10 }), { previousKeys: ["destinos?v=9"], background: (p) => bg.push(p) })).toEqual({ arbol: 9 });
    expect(arbol.n).toBe(0);
    await Promise.all(bg);
    now += 1000;
    expect(await c.get("destinos?v=10", POLICY, slow(arbol, { arbol: 10 }), { previousKeys: ["destinos?v=9"], background: (p) => bg.push(p) })).toEqual({ arbol: 9 });
    expect(arbol.n).toBe(1);
    await Promise.all(bg);
    now += 1000;
    expect(await c.get("destinos?v=10", POLICY, slow(arbol, { arbol: 11 }), { previousKeys: ["destinos?v=9"], background: (p) => bg.push(p) })).toEqual({ arbol: 10 });
  });

  it("REQ-11076: sin `swr` (o sin waitUntil) todo sigue como hoy: vencida, se espera la carga", async () => {
    const now = 10_000_000;
    const l2 = memL2();
    l2.data.set("k?v=1", { at: now - 3600_000, body: JSON.stringify({ v: "vieja" }) });
    const c = createSharedCache({ l2, now: () => now });
    const loads = { n: 0 };
    expect(await c.get("k?v=1", POLICY, slow(loads, { v: "nueva" }), { background: () => {} })).toEqual({ v: "nueva" });
    expect(await c.get("k?v=1", { ttlSec: 0, staleSec: 86400 }, slow(loads, { v: "otra" }), { swr: true })).toEqual({ v: "otra" });
    expect(loads.n).toBe(2);
  });

  it("REQ-11076: pasado staleSec no hay copia que servir: se carga en la respuesta, como hoy", async () => {
    const now = 10_000_000;
    const l2 = memL2();
    l2.data.set("catalog?language=es&v=7", { at: now - 2 * 86400_000, body: JSON.stringify({ v: "muy vieja" }) });
    const c = createSharedCache({ l2, now: () => now });
    const loads = { n: 0 };
    expect(await c.get("catalog?language=es&v=7", POLICY, slow(loads, { v: "nueva" }), { swr: true, background: () => {} })).toEqual({ v: "nueva" });
    expect(loads.n).toBe(1);
  });

  it("REQ-11076: si la reconstrucción en segundo plano falla, la copia vencida sigue sirviendo y la siguiente petición vuelve a intentar", async () => {
    let now = 10_000_000;
    const l2 = memL2();
    l2.data.set("catalog?language=es&v=7", { at: now - 3600_000, body: JSON.stringify({ v: "vieja" }) });
    const errors: string[] = [];
    const c = createSharedCache({ l2, now: () => now, onError: (w) => errors.push(w) });
    const bg: Promise<unknown>[] = [];
    const falla = async () => { throw new Error("D1 saturada"); };
    expect(await c.get("catalog?language=es&v=7", POLICY, falla, { swr: true, background: (p) => bg.push(p) })).toEqual({ v: "vieja" });
    await Promise.all(bg);
    expect(errors).toContain("background-refresh");
    now += 61_000; // pasa la guarda por llave
    const loads = { n: 0 };
    expect(await c.get("catalog?language=es&v=7", POLICY, slow(loads, { v: "nueva" }), { swr: true, background: (p) => bg.push(p) })).toEqual({ v: "vieja" });
    expect(loads.n).toBe(1);
  });

  it("REQ-11076: loadCatalog pide `swr` y `cached` le pasa el waitUntil (igual que a previousKeys)", () => {
    const snapshot = readFileSync("src/catalog/snapshot.ts", "utf8");
    expect(snapshot).toMatch(/swr:\s*true/);
    const edge = readFileSync("src/cache/edge.ts", "utf8");
    expect(edge).toMatch(/stale\?\.swr/);
  });
});
