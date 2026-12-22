// REQ-11454 (reporte de D1 del 19-12-2026, run 50515742014): «Otras experiencias en la ciudad» leía Tour + TourTranslation
// en cada visita a la ficha (32,699 veces al día). Con la caché por ciudad, todas las fichas de una ciudad comparten la lectura.
// npx vitest run src/ficha/others-cache.test.ts
import { describe, expect, it } from "vitest";
import { withCityCache, type OthersDeps } from "./others";
import type { OtherTourRow } from "./lib/others-input";

const fila = (id: string) => ({ id }) as unknown as OtherTourRow;

function base(ids: string[]) {
  const pedidos: Parameters<OthersDeps["toursInCity"]>[0][] = [];
  const deps: OthersDeps = { toursInCity: async (q) => { pedidos.push(q); return ids.slice(0, q.take).map(fila); } };
  const memo = new Map<string, Promise<unknown>>();
  const cache = <T>(key: string, load: () => Promise<T>) => { if (!memo.has(key)) memo.set(key, load()); return memo.get(key) as Promise<T>; };
  return { pedidos, memo, deps: withCityCache(deps, cache) };
}

describe("REQ-11454: otras experiencias de la ficha con caché por ciudad", () => {
  it("REQ-11454: dos fichas de la misma ciudad comparten una sola lectura; cada una quita su propio tour", async () => {
    const { pedidos, deps } = base(["a", "b", "c", "d"]);
    const q = { cityId: 10, paid: false, take: 3, langs: ["es", "en"] };
    expect((await deps.toursInCity({ ...q, excludeId: "a" })).map((r) => r.id)).toEqual(["b", "c", "d"]);
    expect((await deps.toursInCity({ ...q, excludeId: "c" })).map((r) => r.id)).toEqual(["a", "b", "d"]);
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0]).toMatchObject({ cityId: 10, paid: false, take: 4, excludeId: "", langs: ["en", "es", "pt", "de", "fr", "it"] }); // uno de más por la ficha que se quita
  });
  it("REQ-11454: si la ficha no está en la lista, salen `take` y no uno de más", async () => {
    const { deps } = base(["a", "b", "c", "d"]);
    expect((await deps.toursInCity({ cityId: 10, paid: true, take: 3, langs: ["es"], excludeId: "zz" })).map((r) => r.id)).toEqual(["a", "b", "c"]);
  });
  it("REQ-11454: la llave separa ciudad y pago o gratis; los 6 idiomas comparten copia", async () => {
    const { memo, deps } = base(["a"]);
    for (const q of [{ cityId: 10, paid: false, langs: ["es"] }, { cityId: 20, paid: false, langs: ["es"] }, { cityId: 10, paid: true, langs: ["es"] }, { cityId: 10, paid: false, langs: ["pt", "es", "en"] }])
      await deps.toursInCity({ ...q, take: 12, excludeId: "x" });
    expect(memo.size).toBe(3);
  });
});
