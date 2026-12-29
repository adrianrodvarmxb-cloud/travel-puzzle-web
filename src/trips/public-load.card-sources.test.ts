import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { loadCardSources, toCard, type CardSource, type CardSourcesMemo } from "./public-load";
import { POLICY } from "@/cache/edge";
import { KV_FAMILIES, LEASE_FAMILIES } from "@/cache/lib/tiered-l2";

// Fila mínima de Trip como la devuelve Prisma (con agencia y fechas Date).
const row = (id: string, kind = "tour") => ({
  id, slug: id, code: `C-${id}`, kind, status: "published", titleEs: `Viaje ${id}`, titleEn: "", summaryEs: "Resumen", summaryEn: "",
  descriptionEs: "", descriptionEn: "", countries: ["PE"], cities: ["Cusco"], durationDays: 1, priceFrom: 100, currency: "USD", priceNote: "",
  dates: [], hotelPickup: false, itinerary: [], includes: [], excludes: [], visaInfo: "", images: [], languages: [], options: [], extras: [],
  highlights: [], category: null, availability: { weekdays: [], slots: [], closedDates: [], seasons: [] }, cancellation: { type: "standard", tiers: [] },
  minNoticeHours: 24, meetingPoints: [], translations: { en: { title: { text: `Trip ${id}` } } }, agencyId: "ag1", agency: { name: "Inca World" },
  createdAt: new Date("2026-12-01T00:00:00Z"), updatedAt: new Date("2026-12-02T00:00:00Z"),
});

// Memo de prueba: guarda por interruptores (como la llave real) y pasa por JSON como la caché del Worker.
const jsonMemo = () => {
  const store = new Map<string, string>();
  const memo: CardSourcesMemo = async (vis, load) => {
    const k = `${vis.own}/${vis.transport}`;
    if (!store.has(k)) store.set(k, JSON.stringify(await load()));
    return JSON.parse(store.get(k)!) as CardSource[];
  };
  return memo;
};

describe("REQ-11454: tarjetas de viajes propios con una sola lectura de D1 para todos los idiomas", () => {
  it("REQ-11454: dos idiomas comparten la misma lectura de Trip + Agency", async () => {
    const read = vi.fn(async () => [row("a"), row("b")] as never);
    const memo = jsonMemo();
    const vis = { own: true, transport: false } as never;
    const es = (await loadCardSources(vis, memo, read)).map((s) => toCard(s, "es", null));
    const en = (await loadCardSources(vis, memo, read)).map((s) => toCard(s, "en", null));
    expect(read).toHaveBeenCalledTimes(1);
    expect(es.map((c) => c.title)).toEqual(["Viaje a", "Viaje b"]);
    expect(en.map((c) => c.title)).toEqual(["Trip a", "Trip b"]);
  });
  it("REQ-11454: tras pasar por la caché (JSON) la tarjeta conserva proveedor y fecha de alta", async () => {
    const [s] = await loadCardSources({ own: true, transport: false } as never, jsonMemo(), async () => [row("a")] as never);
    const card = toCard(s, "es", null);
    expect(card.provider).toBe("Inca World");
    expect(card.createdAt).toBe(Date.parse("2026-12-01T00:00:00Z"));
  });
  it("REQ-11454: filtra por tipo visible antes de guardar", async () => {
    const out = await loadCardSources({ own: true, transport: false } as never, jsonMemo(), async () => [row("a"), row("t", "transporte")] as never);
    expect(out.map((s) => s.id)).toEqual(["a"]);
  });
  it("REQ-11454: un error de D1 no se guarda (la siguiente visita vuelve a leer)", async () => {
    const memo = jsonMemo();
    const read = vi.fn().mockRejectedValueOnce(new Error("D1 saturada")).mockResolvedValue([row("a")]);
    const vis = { own: true, transport: false } as never;
    await expect(loadCardSources(vis, memo, read)).rejects.toThrow("D1 saturada");
    expect((await loadCardSources(vis, memo, read)).length).toBe(1);
  });
  // REQ-11454 (20-12-2026, run 50587607436): la copia por centro de datos se rearmaba 2,114 veces al día (3 páginas, 2.7 M
  // filas). Pasa a KV con candado y rearmado en segundo plano (4.6 MB: dato pesado del gate A de REQ-11002); misma frescura.
  it("REQ-11454: el memo real va sin idioma, en KV con candado y swr, y mira cada 5 min si hubo ediciones", () => {
    const src = readFileSync("src/trips/card-sources-cache.ts", "utf8");
    expect(src).toMatch(/cacheKey\("tripCardSources", \{ own: [^}]*, sello, [^}]*\}\), HORA, load, \{ swr: true \}\)/);
    expect(src).toMatch(/cacheKey\("tripSello", [^)]*\), POLICY\.toursList, ultimaEdicion\)/);
    expect(src).not.toMatch(/lang/);
    expect(POLICY.toursList.ttlSec).toBe(300);
    expect(KV_FAMILIES).toContain("tripCardSources");
    expect(LEASE_FAMILIES).toContain("tripCardSources");
    expect(readFileSync("src/trips/public-load.ts", "utf8")).toMatch(/loadCardSources\(vis, tripCardSourcesMemo\)/);
  });
});
