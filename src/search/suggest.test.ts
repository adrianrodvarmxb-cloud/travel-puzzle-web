import { describe, expect, it, vi } from "vitest";
import type { CatalogEntry } from "@/catalog/lib/query";
import { guiasDe } from "./guias";
import { sugerirGuias } from "./lib/guias";
import { repartir } from "./lib/suggest";
import { isSearchSuggest, recoverFor, suggestFor, type SuggestDeps } from "./suggest";

let n = 0;
const e = (cityId: number, cityNames: string[], text: string, categoryId = 12, reviews = 1): CatalogEntry => ({
  id: `T${++n}`, cityId, countryId: 10, categoryId, price: 0, rating: 5, reviews, durationMinutes: 120, createdAt: 0, updatedAt: 0,
  text, cityNames, countryNames: ["espana"],
});
const entries = [
  e(1, ["barcelona"], "free tour barcelona gotico", 12, 50),
  e(1, ["barcelona"], "museo picasso barcelona", 20, 9),
  e(3, ["roma", "rome"], "free tour roma coliseo", 12, 99),
];
const deps = (env: SuggestDeps["env"], over: Partial<SuggestDeps> = {}): SuggestDeps => ({
  loadCatalog: async () => entries,
  cityTranslations: async (ids) => ids.map((id) => ({ id, translations: JSON.stringify(id === 1 ? { es: "Barcelona", en: "Barcelona" } : { es: "Roma", en: "Rome" }) })),
  countryTranslations: async (ids) => ids.map((id) => ({ id, translations: { es: "España", en: "Spain" } })),
  tourTitles: async (ids, language) => ids.map((tourId) => ({ tourId, language, title: `Título ${tourId}` })),
  env, ...over,
});
const ON = { SEARCH_SUGGEST_ENABLED: "true", SEARCH_V2_ENABLED: "true", SEARCH_FUZZY_ENABLED: "true" };

describe("REQ-290 SEARCH_SUGGEST_ENABLED", () => {
  it("solo «true» la enciende (sin la variable, apagada)", () => {
    expect(isSearchSuggest("true")).toBe(true);
    for (const v of [undefined, "false", "1", "TRUE"]) expect(isSearchSuggest(v)).toBe(false);
  });
  it("apagada: no responde nada ni lee el catálogo", async () => {
    const load = vi.fn(async () => entries);
    expect(await suggestFor(deps({}, { loadCatalog: load }), "barc", "es")).toBeNull();
    expect(await recoverFor(deps({}, { loadCatalog: load }), "barc", "es")).toBeNull();
    expect(load).not.toHaveBeenCalled();
  });
});

describe("REQ-290/291 sugerencias con nombres reales", () => {
  it("«barc» → Barcelona (con su conteo) y sus tours por reseñas", async () => {
    const r = (await suggestFor(deps(ON), "barc", "es"))!;
    expect(r.items[0]).toEqual({ group: "destination", label: "Barcelona", href: "/tours?search=Barcelona", hint: "2 tours" });
    expect(r.items.filter((x) => x.group === "tour").map((x) => x.href)).toEqual(["/tours/T1", "/tours/T2"]);
  });
  it("«Barselona» → corregido: «Mostrando resultados de Barcelona»", async () => {
    const r = (await suggestFor(deps(ON), "Barselona", "es"))!;
    expect(r.corrected).toBe(true);
    expect(r.correctedLabel).toBe("Barcelona");
  });
  it("«Rma» → «¿Quisiste decir Roma?» sin corregir", async () => {
    const r = (await suggestFor(deps(ON), "Rma", "es"))!;
    expect(r.corrected).toBe(false);
    expect(r.items[0]).toMatchObject({ group: "didYouMean", label: "Roma" });
  });
  it("menos de 3 letras: lista vacía sin leer nada", async () => {
    const load = vi.fn(async () => entries);
    expect((await suggestFor(deps(ON, { loadCatalog: load }), "ba", "es"))!.items).toEqual([]);
    expect(load).not.toHaveBeenCalled();
  });
  it("un nombre o un título inválido se descarta y no tumba la respuesta", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = (await suggestFor(deps(ON, {
      cityTranslations: async (ids) => ids.map((id) => ({ id, translations: "{no es json" })),
      tourTitles: async (ids) => ids.map((tourId) => ({ tourId, language: "es", title: 42 })),
    }), "barc", "es"))!;
    expect(r.items.filter((x) => x.group !== "category")).toEqual([]);
    expect(err).toHaveBeenCalled();
    err.mockRestore();
  });
  it("sin SEARCH_FUZZY no hay corrección (solo prefijo)", async () => {
    const r = (await suggestFor(deps({ ...ON, SEARCH_FUZZY_ENABLED: "false" }), "Barselona", "es"))!;
    expect(r.corrected).toBe(false);
  });
});

describe("REQ-292 cero resultados", () => {
  it("una sola alternativa con resultados se aplica sola; siempre hay WhatsApp", async () => {
    const r = (await recoverFor(deps(ON), "coliseo submarino", "es"))!;
    expect(r.autoApply).toBe("coliseo");
    expect(r.alternatives[0].tours[0]).toEqual({ group: "tour", label: "Título T3", href: "/tours/T3" });
    expect(r.whatsapp.startsWith("https://wa.me/5215536490320?text=")).toBe(true);
    expect(r.popular.map((x) => x.label)).toEqual(["Barcelona", "Roma"]);
  });
});

describe("REQ-1615: los viajes de agencia salen en el autocompletado", () => {
  const trips = [
    { id: "t1", title: "Fortaleza de Kuélap", path: "/viajes/peru/kuelap", countries: ["PE"], cities: ["Chachapoyas"], places: "Perú" },
    { id: "t2", title: "Barcelona gastronómica", path: "/viajes/espana/barcelona-gastro", countries: ["ES"], cities: ["Barcelona"], places: "España" },
  ];

  it("REQ-1615: un viaje que solo existe como viaje (Kuélap) aparece con los tours (REQ-11820: un solo grupo) con su ficha", async () => {
    const r = (await suggestFor(deps(ON, { loadTrips: async () => trips }), "kuelap", "es"))!;
    const t = r.items.filter((x) => x.group === "tour");
    expect(t).toEqual([{ group: "tour", label: "Fortaleza de Kuélap", href: "/viajes/peru/kuelap", hint: "Perú" }]);
  });

  it("REQ-1615, REQ-11218: los viajes (con costo) van antes de los tours y de los tipos de actividad; sin loadTrips todo sigue igual", async () => {
    const con = (await suggestFor(deps(ON, { loadTrips: async () => trips }), "barcelona", "es"))!;
    expect(con.items.filter((x) => x.group === "tour").map((x) => x.href)).toEqual(["/viajes/espana/barcelona-gastro", "/tours/T1", "/tours/T2"]);
    const sin = (await suggestFor(deps(ON), "barcelona", "es"))!;
    expect(sin.items.some((x) => x.href.startsWith("/viajes/"))).toBe(false);
  });

  it("REQ-1615: si cargar los viajes falla, las sugerencias de tours siguen saliendo", async () => {
    const r = (await suggestFor(deps(ON, { loadTrips: async () => { throw new Error("D1 caída"); } }), "barcelona", "es"))!;
    expect(r.items.some((x) => x.group === "tour" || x.group === "destination")).toBe(true);
    expect(r.items.some((x) => x.href.startsWith("/viajes/"))).toBe(false);
  });
});

describe("REQ-11820: cada tour dice de dónde es (UX-84)", () => {
  const loadPages = async () => ({ hrefs: new Map([["ciudad:1", { href: "/destinos/es/barcelona", count: 2, nombre: "Barcelona" }]]), attractions: [] });
  it("REQ-11820: con la ciudad al lado, salvo que el título ya la diga", async () => {
    const de = async (title: string) => (await suggestFor(deps(ON, { loadPages, tourTitles: async (ids, language) => ids.map((tourId) => ({ tourId, language, title })) }), "barcelona", "es"))!.items.find((x) => x.group === "tour")!.hint;
    expect(await de("Cena con flamenco")).toBe("Barcelona");
    expect(await de("Barcelona en bici")).toBeUndefined();
  });
});

describe("REQ-11759: el buscador lleva a la página del destino y de la atracción", () => {
  const pages = { hrefs: new Map([["ciudad:1", { href: "/destinos/es/barcelona", count: 40 }]]), attractions: [{ label: "Sagrada Familia, Barcelona", href: "/destinos/es/barcelona/sagrada-familia", count: 9 }] };
  it("REQ-11759: la ciudad abre su página y la atracción sale enseguida con su conteo", async () => {
    const r = (await suggestFor(deps(ON, { loadPages: async () => pages }), "barc", "es"))!;
    expect(r.items[0]).toMatchObject({ group: "destination", href: "/destinos/es/barcelona", hint: "40 tours" });
    expect(r.items[1]).toEqual({ group: "attraction", label: "Sagrada Familia, Barcelona", href: "/destinos/es/barcelona/sagrada-familia", hint: "9 tours" });
  });
  it("REQ-11573: las sugerencias tampoco dicen «gratuito»", async () => {
    const r = (await suggestFor(deps(ON, { tourTitles: async (ids, language) => ids.map((tourId) => ({ tourId, language, title: "Visita gratuita a Montmartre" })) }), "barcelona", "es"))!;
    expect(r.items.find((x) => x.group === "tour")!.label).toBe("Free tour a Montmartre");
  });
  it("REQ-11759: si las páginas fallan, el destino sigue abriendo el listado filtrado", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = (await suggestFor(deps(ON, { loadPages: async () => { throw new Error("D1"); } }), "barc", "es"))!;
    expect(r.items[0].href).toBe("/tours?search=Barcelona");
    err.mockRestore();
  });
});

describe("REQ-11820: todas las páginas en el buscador, con las reglas UX-80…86", () => {
  const pages = {
    hrefs: new Map([["ciudad:1", { href: "/destinos/es/barcelona", count: 40, donde: "España" }]]),
    attractions: [
      ...["Sagrada Familia", "Parque Güell", "Casa Batlló", "Camp Nou"].map((n, i) => ({ label: `${n}, Barcelona`, href: `/destinos/es/barcelona/a${i}`, count: 9 })),
      { label: "Tours gastronómicos en Barcelona", href: "/destinos/es/barcelona/gastronomia", count: 7, actividad: true },
    ],
  };
  const guias = [1, 2, 3].map((i) => ({ label: `Guía ${i} de Barcelona`, href: `/blog/europa/g${i}` }));
  it("REQ-11820: destino, atracción, actividad, tours y guías salen agrupados en ese orden y con tope de 10", async () => {
    const r = (await suggestFor(deps(ON, { loadPages: async () => pages, loadGuides: async () => guias }), "barcelona", "es"))!;
    expect([...new Set(r.items.map((x) => x.group))]).toEqual(["destination", "attraction", "activity", "tour", "guide"]);
    expect(r.items).toHaveLength(10);
    expect(r.items[0].hint).toBe("España · 40 tours");
  });
  it("REQ-11820: si las guías fallan, lo demás sigue saliendo", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = (await suggestFor(deps(ON, { loadGuides: async () => { throw new Error("x"); } }), "barcelona", "es"))!;
    expect(r.items.length).toBeGreaterThan(0);
    err.mockRestore();
  });
  it("REQ-11820: el recorte de celular conserva un elemento de cada grupo y el orden", () => {
    const l = ["d", "a", "a", "a", "a", "t", "t", "t", "g", "g"].map((group, i) => ({ group, i }));
    expect(repartir(l, 6).map((x) => x.group)).toEqual(["d", "a", "a", "t", "t", "g"]);
  });
  it("REQ-11820: las guías reales salen por país, ciudad o tema, sin abrir borradores", () => {
    vi.stubEnv("BLOG_ENABLED", "true"); vi.stubEnv("PRIMERA_PIEZA_ENABLED", "true");
    const todas = guiasDe("es");
    expect(sugerirGuias(todas, "guía de china")[0]?.href).toBe("/blog/china");
    expect(sugerirGuias(todas, "visa china")[0]?.href).toBe("/blog/china");
    expect(todas.some((g) => g.href.startsWith("/destinos/"))).toBe(true);
    expect(sugerirGuias(todas, "tours")).toEqual([]);
    vi.unstubAllEnvs();
  });
});
