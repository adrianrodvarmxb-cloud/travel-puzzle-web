// REQ-11236: catálogo de Mila confiable y a tiempo (índice precalculado, mismo resultado, tiempo medido, salud).
import { describe, it, expect, vi } from "vitest";
import { buscarAgente } from "./buscar";
import { indiceTours, prefiltroTours, type TourIndiceRow } from "./lib/catalogo";
import { evaluarSaludAgente, UMBRAL_AVISO_MS } from "./lib/salud";
import { indiceToursAgente, type CatalogoDeps } from "./catalogo";
import { KV_FAMILIES, LEASE_FAMILIES } from "@/cache/lib/tiered-l2";

const mem = vi.hoisted(() => ({ llaves: [] as { key: string; policy: unknown; opts: unknown }[], filas: [] as Record<string, unknown>[] }));
vi.mock("@/lib/prisma", () => ({ getD1: () => ({ prepare: () => ({ bind: () => ({ all: async () => ({ results: mem.filas }) }) }) }) }));
vi.mock("@/cache/edge", async (real) => ({ ...(await real<typeof import("@/cache/edge")>()), cached: (key: string, policy: unknown, load: () => unknown, opts: unknown) => { mem.llaves.push({ key, policy, opts }); return load(); } }));

const rates = { USD: 18, EUR: 20.5, date: "10/12/2026" };
const fila = (i: number, title: string, ciudad: string, providerId = "tangol", priceValue = 98, priceCurrency = "USD") => ({
  id: `t${i}`, slug: `tour-${i}`, providerId, priceValue, priceCurrency, durationMinutes: 120, departureDates: "[]", title, brief: "Con guía",
  citySlug: `c-${i}`, cityTranslations: JSON.stringify({ es: ciudad }), countryIso2: "AR", countryTranslations: JSON.stringify({ es: "Argentina" }),
}) as unknown as TourIndiceRow;
const filas = [
  ...Array.from({ length: 5000 }, (_, i) => fila(i, `Free tour por el centro ${i}`, `Ciudad ${i % 300}`, "freetour", 0, "EUR")),
  fila(9001, "Glaciar Perito Moreno en privado", "El Calafate"),
];
const deps = (tours = vi.fn(async () => filas)): CatalogoDeps => ({ tarjetas: async () => [], agencias: async () => [], tours });
const env = { FREETOUR_CHATBOT_ENABLED: "true", SITE_URL: "https://travelpuzzle.com.mx" };

describe("REQ-11236: búsqueda de Mila confiable y a tiempo", () => {
  it("REQ-11236: el índice precalculado filtra igual que el prefiltro", () => {
    const idx = indiceTours(filas);
    for (const q of ["El Calafate", "glaciar privado", "centro 12", "hola"]) expect(idx.filtra(q)).toEqual(prefiltroTours(filas, q));
    expect(idx.size).toBe(5001);
  });
  it("REQ-11236: buscarAgente da el tour con su precio final en pesos y mide el tiempo", async () => {
    const r = await buscarAgente("El Calafate", ["propios", "tangol", "freetour"], env, { deps: async () => deps(), fx: async () => rates });
    expect(r.resultados.map((x) => [x.slug, x.precio])).toEqual([["tour-9001", "Desde MXN $1,817 por persona · Equivale a $98 USD"]]);
    expect(r.resultados[0].enlace).toBe("https://travelpuzzle.com.mx/destinos/ar/c-9001/tour-9001#solicitar");
    expect(typeof r.ms).toBe("number");
  });
  it("REQ-11236: sin tipo de cambio sigue respondiendo (moneda original)", async () => {
    const r = await buscarAgente("glaciar", ["tangol"], env, { deps: async () => deps(), fx: async () => { throw new Error("banxico"); } });
    expect(r.resultados[0].precio).toBe("Desde USD $98 por persona");
  });
  it("REQ-11236: si el índice de tours falla, la búsqueda responde con los viajes (no se cae)", async () => {
    const r = await buscarAgente("glaciar", ["tangol"], env, { deps: async () => deps(vi.fn(async () => { throw new Error("D1"); })), fx: async () => rates });
    expect(r.resultados).toEqual([]);
  });
  it("REQ-11236: 5 mil tours responden muy por debajo de la meta de 1 s", async () => {
    const d = deps();
    await buscarAgente("Barcelona", ["tangol", "freetour"], env, { deps: async () => d, fx: async () => rates }); // arma el índice
    const r = await buscarAgente("El Calafate", ["tangol", "freetour"], env, { deps: async () => d, fx: async () => rates });
    expect(r.ms).toBeLessThan(250);
  });
  it("REQ-11236: salud avisa si falla, si tarda o si no encuentra nada; calla si va bien o está apagada", () => {
    const ok = [{ q: "El Calafate", ms: 120, resultados: 3 }];
    expect(evaluarSaludAgente(200, ok)).toBeNull();
    expect(evaluarSaludAgente(404, null)).toBeNull();
    expect(evaluarSaludAgente(503, null)).toContain("no responde (HTTP 503)");
    expect(evaluarSaludAgente(0, null)).toContain("sin respuesta");
    expect(evaluarSaludAgente(200, [{ q: "Barcelona", ms: UMBRAL_AVISO_MS + 1, resultados: 2 }])).toContain("tarda 1501 ms en «Barcelona»");
    expect(evaluarSaludAgente(200, [{ q: "Barcelona", ms: 10, resultados: 0, error: "D1" }])).toContain("falla en «Barcelona» (D1)");
    expect(evaluarSaludAgente(200, [{ q: "a", ms: 10, resultados: 0 }, { q: "b", ms: 10, resultados: 0 }])).toContain("no encuentra nada");
  });
});

// #1648: la primera búsqueda armaba el índice de D1 (~39 mil filas) cada 5 min en cada centro de datos: 2.0 → 5.4 s.
describe("REQ-11776: la búsqueda de Mila no arma el índice mientras el cliente espera", () => {
  it("REQ-11776: el índice vive en KV con candado y la copia vencida se sirve mientras se rearma; dura a lo más un día", async () => {
    mem.llaves = [];
    await indiceToursAgente("es", { freetour: true });
    const [{ key, policy, opts }] = mem.llaves;
    expect(key.split("?")[0]).toBe("agenteTours");
    expect(KV_FAMILIES).toContain("agenteTours");
    expect(LEASE_FAMILIES).toContain("agenteTours");
    expect(opts).toEqual({ swr: true });
    const { ttlSec, staleSec } = policy as { ttlSec: number; staleSec: number };
    expect(ttlSec).toBe(3 * 3600);
    expect(ttlSec + staleSec).toBe(86400);
  });
  it("REQ-11776: apagar un proveedor cambia la llave: no se sirve su copia guardada", async () => {
    mem.llaves = [];
    await indiceToursAgente("es");
    vi.stubEnv("TANGOL_ENABLED", process.env.TANGOL_ENABLED === "true" ? "false" : "true");
    await indiceToursAgente("es");
    vi.unstubAllEnvs();
    expect(mem.llaves[0].key).not.toBe(mem.llaves[1].key);
  });
  it("REQ-11776: guarda solo las 5 fechas que la búsqueda muestra", async () => {
    const fechas = Array.from({ length: 30 }, (_, i) => `2027-01-${String(i + 1).padStart(2, "0")}`);
    mem.filas = [{ id: "t1", priceValue: "98", departureDates: JSON.stringify(fechas) }];
    expect(await indiceToursAgente("es")).toEqual([{ id: "t1", priceValue: 98, departureDates: fechas.slice(0, 5) }]);
  });
  it("REQ-11776: el precio sale al momento de D1, con «Desde», aunque la lista guardada traiga el de ayer; lo retirado no se ofrece", async () => {
    const filas = [fila(1, "Glaciar A", "El Calafate"), fila(2, "Glaciar B", "El Calafate")];
    const preciosVivos = vi.fn(async () => new Map([["tour-1", { priceValue: 200, priceCurrency: "USD" }]]));
    const r = await buscarAgente("glaciar", ["tangol"], env, { deps: async () => ({ ...deps(vi.fn(async () => filas)), preciosVivos }), fx: async () => rates });
    expect(preciosVivos).toHaveBeenCalledWith(["tour-1", "tour-2"]);
    expect(r.resultados.map((x) => [x.slug, x.precio])).toEqual([["tour-1", "Desde MXN $3,708 por persona · Equivale a $200 USD"]]);
  });
  it("REQ-11742, REQ-12333: un tour de Tangol con tarifa por grupo no se anuncia «por persona»", async () => {
    const filas = [fila(1, "Glaciar A", "El Calafate"), fila(2, "Glaciar B", "El Calafate")];
    const preciosVivos = async () => new Map([["tour-1", { priceValue: 200, priceCurrency: "USD", externalId: 469 }], ["tour-2", { priceValue: 200, priceCurrency: "USD", externalId: 1 }]]);
    const r = await buscarAgente("glaciar", ["tangol"], env, { deps: async () => ({ ...deps(vi.fn(async () => filas)), preciosVivos }), fx: async () => rates });
    const precio = (slug: string) => r.resultados.find((x) => x.slug === slug)?.precio;
    expect(precio("tour-1")).toMatch(/por grupo/);
    expect(precio("tour-1")).not.toMatch(/por persona/);
    expect(precio("tour-2")).toMatch(/por persona/);
  });
  it("REQ-11776: si D1 no da los precios, responde con los guardados; un free tour no lleva «Desde»", async () => {
    const filas = [fila(1, "Glaciar A", "El Calafate"), fila(2, "Glaciar B", "El Calafate", "freetour", 0, "EUR")];
    const preciosVivos = async () => { throw new Error("D1"); };
    const r = await buscarAgente("glaciar", ["tangol", "freetour"], env, { deps: async () => ({ ...deps(vi.fn(async () => filas)), preciosVivos }), fx: async () => rates });
    expect(r.resultados.map((x) => x.precio)).toEqual(["Desde MXN $1,817 por persona · Equivale a $98 USD", expect.stringMatching(/^Free tour/)]);
  });
});
