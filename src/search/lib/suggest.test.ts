import { describe, expect, it } from "vitest";
import { queryCatalog, type CatalogEntry } from "@/catalog/lib/query";
import type { FuzzyResult } from "./fuzzy";
import {
  cleanQuery, didYouMean, dropOneWord, highlight, visibles, nextActive, planRecovery, planSuggestions, suggestCategories,
  suggestDestinations, MAX_ITEMS_DESKTOP, MIN_CHARS, DEBOUNCE_MS, MAX_ITEMS_MOBILE,
} from "./suggest";
import { categoryHref, fill, searchHref, suggestCopy, tourCount, whatsappHref, WHATSAPP_NUMBER } from "./suggest-copy";

let n = 0;
const e = (cityId: number, cityNames: string[], countryId: number, countryNames: string[], text: string, categoryId: number | null = 12, reviews = 1): CatalogEntry => ({
  id: `T${++n}`, cityId, countryId, categoryId, price: 0, rating: 5, reviews, durationMinutes: 120, createdAt: 0, updatedAt: 0,
  text, cityNames, countryNames,
});
const entries: CatalogEntry[] = [
  e(1, ["barcelona"], 10, ["espana", "spain"], "free tour barcelona gotico", 12, 50),
  e(1, ["barcelona"], 10, ["espana", "spain"], "tapas barcelona gastronomia", 5, 30),
  e(1, ["barcelona"], 10, ["espana", "spain"], "museo picasso barcelona entradas", 20, 10),
  e(2, ["barbastro"], 10, ["espana", "spain"], "free tour barbastro"),
  e(3, ["roma", "rome"], 20, ["italia", "italy"], "free tour roma coliseo", 12, 99),
  e(3, ["roma", "rome"], 20, ["italia", "italy"], "coliseo entradas roma", 20, 70),
  e(4, ["cusco"], 30, ["peru"], "free tour cusco"),
];
const res = (text: string, extra: Partial<FuzzyResult> = {}): FuzzyResult => ({ text, changes: [], suggestions: [], ...extra });

describe("REQ-290 autocompletado agrupado", () => {
  it("desde 3 caracteres, debounce 250 ms, máx. 10 en escritorio y 6 en celular", () => {
    expect([MIN_CHARS, DEBOUNCE_MS, MAX_ITEMS_DESKTOP, MAX_ITEMS_MOBILE]).toEqual([3, 250, 10, 6]);
    expect(cleanQuery("ba")).toBeNull();
    expect(cleanQuery("  bar ")).toBe("bar");
    expect(cleanQuery("b a")).toBeNull();
    expect(cleanQuery("x".repeat(200))!.length).toBe(80);
    expect(cleanQuery("bar\u0000celona")).toBe("bar celona");
  });
  it("destinos que empiezan con lo escrito, los de más tours primero", () => {
    expect(suggestDestinations(entries, res("bar")).map((d) => `${d.kind}:${d.id}`)).toEqual(["city:1", "city:2"]);
    expect(suggestDestinations(entries, res("esp")).map((d) => `${d.kind}:${d.id}`)).toEqual(["country:10"]);
  });
  it("el destino corregido por S2 va primero aunque lo escrito no empiece igual", () => {
    const r = res("barcelona", { changes: [{ from: "varselona", to: "barcelona", kind: "typo" }] });
    expect(suggestDestinations(entries, r)[0]).toEqual({ kind: "city", id: 1, count: 3, corrected: true });
  });
  it("tipos de actividad por palabra («museos» → Entradas, museos y pases); nunca «Otros» ni transporte", () => {
    expect(suggestCategories(entries, "museos")).toEqual([{ id: "entradas", count: 2 }]);
    expect(suggestCategories(entries, "gastro")).toEqual([{ id: "gastronomia", count: 1 }]);
    expect(suggestCategories(entries, "otros")).toEqual([]);
    expect(suggestCategories(entries, "transporte")).toEqual([]);
  });
  it("el plan respeta el tope de 10 y trae tours por reseñas", () => {
    const p = planSuggestions(entries, res("roma"), true);
    expect(p.destinations.map((d) => d.id)).toEqual([3]);
    expect(p.tourIds.length).toBeGreaterThan(0);
    expect(p.destinations.length + p.tourIds.length + p.categories.length).toBeLessThanOrEqual(MAX_ITEMS_DESKTOP);
    expect(p.corrected).toBe(false);
  });
});

describe("REQ-290 tours sugeridos solo por palabra o inicio de palabra (hallazgo del ensayo del 6 nov)", () => {
  it("«rma» no trae tours que solo contienen «rma» dentro de otra palabra (germany, forma)", () => {
    const extra = [...entries, e(9, ["berlin"], 40, ["alemania", "germany"], "free tour berlin germany"), e(9, ["berlin"], 40, ["alemania"], "tour en forma de bici")];
    expect(planSuggestions(extra, res("rma"), true).tourIds).toEqual([]);
    expect(planSuggestions(extra, res("forma"), true).tourIds.length).toBe(1);
    expect(planSuggestions(extra, res("colis"), true).tourIds.length).toBe(2);
  });
});

describe("REQ-291 «¿Quisiste decir…?» dentro del desplegable", () => {
  it("«Rma» propone Roma sin filtrar", () => {
    const r = res("Rma", { suggestions: [{ from: "rma", options: ["roma"] }] });
    expect(didYouMean(entries, r)).toEqual([{ kind: "city", id: 3, count: 2, corrected: false }]);
    expect(planSuggestions(entries, r, true).corrected).toBe(false);
  });
  it("sin sugerencias de S2 no hay «¿Quisiste decir…?»", () => {
    expect(didYouMean(entries, res("roma"))).toEqual([]);
  });
});

describe("REQ-292 cero resultados con salida", () => {
  it("alternativas quitando una palabra (sin contar palabras vacías)", () => {
    expect(dropOneWord("tour nocturno en roma")).toEqual(["nocturno roma", "tour roma", "tour nocturno"]);
    expect(dropOneWord("roma")).toEqual([]);
    expect(dropOneWord("en roma")).toEqual([]);
  });
  it("solo alternativas con resultados, con hasta 3 tours de vista previa; una sola → se aplica sola", () => {
    const p = planRecovery(entries, res("coliseo submarino"), true);
    expect(p.alternatives.map((a) => a.query)).toEqual(["coliseo"]);
    expect(p.alternatives[0].tourIds.length).toBeLessThanOrEqual(3);
    expect(p.autoApply).toBe("coliseo");
  });
  it("sin alternativas: destinos populares y tipos de actividad con tours", () => {
    const p = planRecovery(entries, res("zzzz"), true);
    expect(p.alternatives).toEqual([]);
    expect(p.autoApply).toBeNull();
    expect(p.popular[0]).toMatchObject({ kind: "city", id: 1 });
    expect(p.categories.map((c) => c.id)).not.toContain("otros");
  });
});

describe("REQ-293 teclado y resaltado", () => {
  it("flechas dan la vuelta, Inicio/Fin y Escape regresa al cuadro de texto", () => {
    expect(nextActive(-1, "ArrowDown", 3)).toBe(0);
    expect(nextActive(2, "ArrowDown", 3)).toBe(0);
    expect(nextActive(0, "ArrowUp", 3)).toBe(2);
    expect(nextActive(-1, "ArrowUp", 3)).toBe(2);
    expect(nextActive(1, "Home", 3)).toBe(0);
    expect(nextActive(1, "End", 3)).toBe(2);
    expect(nextActive(1, "Escape", 3)).toBe(-1);
    expect(nextActive(1, "a", 3)).toBe(1);
    expect(nextActive(0, "ArrowDown", 0)).toBe(-1);
  });
  it("REQ-11820: resalta lo escrito esté donde esté, palabra por palabra, sin importar acentos ni mayúsculas (UX-85)", () => {
    expect(highlight("Barcelona", "bar")).toEqual([{ text: "Bar", strong: true }, { text: "celona", strong: false }]);
    expect(highlight("Ciudad de México", "mexi")).toEqual([{ text: "Ciudad de ", strong: false }, { text: "Méxi", strong: true }, { text: "co", strong: false }]);
    expect(highlight("China: ¿necesito visa?", "visa china").filter((x) => x.strong).map((x) => x.text)).toEqual(["China", "visa"]);
    expect(highlight("Ciudad de México", "ciudad de mex").filter((x) => x.strong).map((x) => x.text)).toEqual(["Ciudad", "Méx"]);
    expect(highlight("Roma", "xyz")).toEqual([{ text: "Roma", strong: false }]);
    expect(highlight("Roma", "")).toEqual([{ text: "Roma", strong: false }]);
  });
  it("REQ-11820: la lista cierra con «Ver todos los resultados»: 10 renglones en escritorio y 7 en celular (UX-81, UX-88)", () => {
    const items = Array.from({ length: 10 }, (_, i) => ({ group: i < 5 ? "tour" : "guide", n: i }));
    const todos = { group: "all", n: 99 };
    expect(visibles(items, false, todos)).toHaveLength(10);
    expect(visibles(items, true, todos)).toHaveLength(7);
    expect(visibles(items, true, todos).at(-1)).toBe(todos);
    // Solo guías: el listado de tours saldría vacío, así que no se ofrece.
    expect(visibles(items.slice(5), false, todos)).not.toContain(todos);
    expect(visibles([], false, todos)).toEqual([]);
  });
});

describe("REQ-294 textos: solo prometen lo que existe", () => {
  it("REQ-11820: los seis idiomas del sitio completos; otro cae a inglés", () => {
    expect(suggestCopy("es").didYouMean).toBe("¿Quisiste decir…?");
    for (const l of ["pt", "fr", "de", "it"]) {
      expect(suggestCopy(l).viewAll, l).not.toBe(suggestCopy("en").viewAll);
      for (const v of ["viewAll", "showingFor", "noResultsFor", "whatsappText"] as const) expect(suggestCopy(l)[v], l).toContain("{q}");
    }
    expect(suggestCopy("ja")).toEqual(suggestCopy("en"));
  });
  it("ningún texto promete gratis, rapidez, disponibilidad ni precio", () => {
    for (const lang of ["es", "en"]) {
      const all = Object.values(suggestCopy(lang)).join(" ").toLowerCase();
      for (const bad of ["gratis", "free", "inmediat", "instant", "minuto", "minute", "disponib", "availab", "precio", "price", "garant"]) expect(all).not.toContain(bad);
    }
  });
  it("WhatsApp al +52 1 55 3649 0320 con la búsqueda en el mensaje", () => {
    expect(WHATSAPP_NUMBER).toBe("5215536490320");
    const href = whatsappHref("es", "coliseo submarino");
    expect(href.startsWith("https://wa.me/5215536490320?text=")).toBe(true);
    expect(decodeURIComponent(href.split("text=")[1])).toContain("«coliseo submarino»");
  });
  it("enlaces internos y conteos sin Intl", () => {
    expect(searchHref("Ciudad de México")).toBe("/tours?search=Ciudad%20de%20M%C3%A9xico");
    expect(categoryHref("entradas")).toBe("/tours?tipo_act=entradas");
    expect(tourCount(suggestCopy("es"), 1)).toBe("1 tour");
    expect(tourCount(suggestCopy("es"), 1234)).toBe("1234 tours");
    expect(fill("a {x} b {y}", { x: 1 })).toBe("a 1 b {y}");
  });
});

import { suggestTrips, type TripSuggestEntry } from "./suggest";

describe("REQ-1615: viajes de agencia en el autocompletado", () => {
  const trips: TripSuggestEntry[] = [
    { id: "a", title: "Machu Picchu 2 días", path: "/viajes/peru/machu-picchu-2-dias", countries: ["PE"], cities: ["Cusco", "Aguas Calientes"], places: "Perú" },
    { id: "b", title: "Machu Picchu Explorer", path: "/viajes/peru/machu-picchu-explorer", countries: ["PE"], cities: ["Cusco"], places: "Perú" },
    { id: "c", title: "Fortaleza de Kuélap", path: "/viajes/peru/kuelap", countries: ["PE"], cities: ["Chachapoyas"], places: "Perú" },
    { id: "d", title: "Cartagena colonial", path: "/viajes/colombia/cartagena-colonial", countries: ["CO"], cities: ["Cartagena"], places: "Colombia" },
  ];

  it("REQ-1615: encuentra por título, sin acentos ni mayúsculas, y respeta el máximo", () => {
    expect(suggestTrips(trips, "machu", 4).map((t) => t.id)).toEqual(["a", "b"]);
    expect(suggestTrips(trips, "KUELAP", 4).map((t) => t.id)).toEqual(["c"]);
    expect(suggestTrips(trips, "machu", 1)).toHaveLength(1);
  });

  it("REQ-1615: encuentra por ciudad o país del viaje; el título pesa más que el lugar", () => {
    expect(suggestTrips(trips, "chachapoyas", 4).map((t) => t.id)).toEqual(["c"]);
    expect(suggestTrips(trips, "peru", 4).map((t) => t.id)).toEqual(["a", "b", "c"]);
    expect(suggestTrips(trips, "cartagena", 4).map((t) => t.id)).toEqual(["d"]);
  });

  it("REQ-1615: todas las palabras deben coincidir; con menos de 3 letras o sin coincidencia no sugiere nada", () => {
    expect(suggestTrips(trips, "machu explorer", 4).map((t) => t.id)).toEqual(["b"]);
    expect(suggestTrips(trips, "ma", 4)).toEqual([]);
    expect(suggestTrips(trips, "tokio", 4)).toEqual([]);
  });
});

describe("REQ-12397 un lugar que lleva el nombre de otra ciudad", () => {
  const ar = ["argentina"], co = ["colombia"];
  const mapa = [
    e(50, ["rosario"], 60, ar, "tour de messi en rosario argentina", 12, 90),
    e(50, ["rosario"], 60, ar, "paseo en velero desde rosario argentina", 12, 40),
    e(51, ["cartagena"], 61, co, "tour a las islas del rosario y playa blanca cartagena colombia", 12, 5),
  ];
  it.each(["islas del rosario", "islas rosario"])("REQ-12397: «%s» lleva al tour de Cartagena, no a Rosario", (q) => {
    const p = planSuggestions(mapa, res(q), true);
    expect(p.destinations).toEqual([]);
    expect(p.tourIds).toEqual([mapa[2].id]);
  });
  it.each(["rosario", "tour rosario", "velero rosario", "hoteles rosario"])("REQ-12397: «%s» sigue llevando a Rosario", (q) => {
    const p = planSuggestions(mapa, res(q), true);
    expect(p.destinations.map((d) => d.id)).toEqual([50]);
    expect(p.tourIds).not.toContain(mapa[2].id);
  });
  it("REQ-12397: /tours lista lo mismo que las sugerencias", () => {
    expect(queryCatalog(mapa, { search: "islas del rosario", searchV2: true }, {}).ids).toEqual([mapa[2].id]);
    expect(queryCatalog(mapa, { search: "velero rosario", searchV2: true }, {}).ids).not.toContain(mapa[2].id);
  });
});
