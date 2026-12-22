import { describe, expect, it } from "vitest";
import { validateGuidesAgainstSite, citiesByExperiences, blogTerms, guidesForToday, cityPagesFromSite, reserveCitiesFromGitHub, CITY_PAGES_PATH } from "./guias-run";
import { sampleGuide, w } from "./fixtures/guias";
import { loadGuides } from "./guias";

const SITE = "https://t.mx";
const pages: Record<string, string> = {
  [`${SITE}/sitemap-index.xml`]: `<sitemapindex><sitemap><loc>${SITE}/s.xml</loc></sitemap></sitemapindex>`,
  [`${SITE}/s.xml`]: `<urlset>${["/destinos/fr/paris", "/destinos/cn/pekin", "/destinos/fr/paris/a", "/destinos/fr/paris/b", "/destinos/cn/pekin/c"].map((u) => `<url><loc>${SITE}${u}</loc></url>`).join("")}</urlset>`,
  [`${SITE}/destinos/fr/paris`]: "<h1>París</h1><p>Página de la ciudad</p>",
  [`${SITE}/destinos/cn/pekin`]: "<h1>Pekín</h1>",
};
const f = async (u: string) => ({ ok: u in pages, status: u in pages ? 200 : 404, text: async () => pages[u] ?? "" });
const now = new Date("2026-11-07T18:00:00Z");

describe("guías de ciudad contra el sitio", () => {
  it("REQ-1232 + REQ-1236: valida de 1 a 5 guías; una no puede repetir ciudad ni término de otra del mismo archivo", async () => {
    const pekin = sampleGuide({ pais: "cn", ciudad: "pekin", nombre: "Pekín", targetTerm: "guia de pekin" });
    const ok = await validateGuidesAgainstSite([sampleGuide(), pekin], { siteUrl: SITE, fetch: f, now, existing: [] });
    expect(ok.ok ? [] : ok.problems).toEqual([]);
    const dup = await validateGuidesAgainstSite([sampleGuide(), sampleGuide()], { siteUrl: SITE, fetch: f, now, existing: [] });
    expect(dup.ok ? [] : dup.problems.join(" ")).toMatch(/guía 2 \(\/destinos\/fr\/paris\): la ciudad fr\/paris ya tiene guía/);
    const seis = await validateGuidesAgainstSite([sampleGuide(), pekin, pekin, pekin, pekin, pekin], { siteUrl: SITE, fetch: f, now, existing: [] });
    expect(seis.ok ? [] : seis.problems).toEqual(["el archivo trae de 1 a 5 guías (arreglo JSON)"]);
    const vacio = await validateGuidesAgainstSite([], { siteUrl: SITE, fetch: f, now, existing: [] });
    expect(vacio.ok ? [] : vacio.problems).toEqual(["el archivo trae de 1 a 5 guías (arreglo JSON)"]);
    expect(w(3)).toBe("texto texto texto");
  });

  it("REQ-1229: ciudades por número de fichas publicadas; la guía no choca con términos del blog", () => {
    expect(citiesByExperiences(new Set(["/destinos/fr/paris/a", "/destinos/fr/paris/b", "/destinos/cn/pekin/c", "/destinos/fr/paris"]))).toEqual(["fr/paris", "cn/pekin"]);
    expect(blogTerms().some((t) => t.label === "EU-01")).toBe(true);
  });
});

// REQ-10963: ciudades con página según el catálogo (endpoint del sitio), no según el sitemap.
const catalogo = [
  { key: "es/sevilla", path: "/destinos/es/sevilla", tours: 119, indexed: false },
  { key: "es/barcelona", path: "/destinos/es/barcelona", tours: 110, indexed: false },
  { key: "fr/paris", path: "/destinos/fr/paris", tours: 95, indexed: true },
  { key: "cn/pekin", path: "/destinos/cn/pekin", tours: 40, indexed: true },
  { key: "ar/rosario", path: "/destinos/ar/rosario", tours: 12, indexed: true },
];
const conCatalogo: Record<string, string> = { ...pages, [`${SITE}${CITY_PAGES_PATH}`]: JSON.stringify(catalogo), [`${SITE}/destinos/es/barcelona`]: "<h1>Barcelona</h1>" };
const fc = async (u: string) => ({ ok: u in conCatalogo, status: u in conCatalogo ? 200 : 404, text: async () => conCatalogo[u] ?? "" });
// REQ-10969: las guías ya publicadas se inyectan; el test no depende de src/destinations/content/guias.json (que el agente diario va llenando).
const yaPublicadas = loadGuides([
  sampleGuide({ pais: "fr", ciudad: "paris", nombre: "París", targetTerm: "guia de prueba de paris" }),
  sampleGuide({ pais: "cn", ciudad: "pekin", nombre: "Pekín", targetTerm: "guia de prueba de pekin" }),
]);

describe("REQ-10963: guías por catálogo (decisión A del PO, 29-11-2026)", () => {
  it("REQ-10963: una ciudad con solo tours de FREETOUR y sin guía (fuera del sitemap) es candidata, y las del calendario del blog van primero", async () => {
    const r = await guidesForToday({ siteUrl: SITE, fetch: fc, existing: yaPublicadas });
    // Sevilla (EU-02) y Barcelona (EU-09) están en el calendario del blog y no tienen guía; París y Pekín ya la tienen.
    expect(r.ciudades.slice(0, 2)).toEqual(["es/sevilla", "es/barcelona"]);
    expect(r.ciudades).toContain("ar/rosario");
    expect(r.ciudades).not.toContain("fr/paris");
  });

  it("REQ-10963: el validador acepta la guía de una ciudad que está en el catálogo aunque no esté en el sitemap", async () => {
    const bcn = sampleGuide({ pais: "es", ciudad: "barcelona", nombre: "Barcelona", targetTerm: "guia de prueba de barcelona" });
    const sinCatalogo = await validateGuidesAgainstSite([bcn], { siteUrl: SITE, fetch: f, now, existing: [] });
    expect(sinCatalogo.ok ? [] : sinCatalogo.problems.join(" ")).toMatch(/no tiene página publicada/);
    const ok = await validateGuidesAgainstSite([bcn], { siteUrl: SITE, fetch: fc, now, existing: [] });
    expect(ok.ok ? [] : ok.problems).toEqual([]);
  });

  it("REQ-10963: si el catálogo no responde, la lista vuelve a los sitemaps (como antes) y se avisa", async () => {
    const log: string[] = [];
    expect(await cityPagesFromSite(SITE, f, (l) => log.push(l))).toBeNull();
    expect(log.join(" ")).toMatch(/catálogo de ciudades/);
    const r = await guidesForToday({ siteUrl: SITE, fetch: f, log: () => {} });
    expect(r.ciudades).not.toContain("es/barcelona");
  });
});

// REQ-10965 (PO, 30-11-2026): el agente de guías da prioridad a las ciudades con proveedores distintos de FREETOUR.
describe("REQ-10965: prioridad a ciudades con proveedores distintos de FREETOUR", () => {
  it("REQ-10965: una ciudad con proveedor distinto de FREETOUR va antes que las del calendario solo FREETOUR; dentro de cada grupo, el orden de siempre", async () => {
    const conProveedores = catalogo.map((c) => ({ ...c, providerIds: c.key === "ar/rosario" ? ["tangol"] : [] }));
    const site: Record<string, string> = { ...conCatalogo, [`${SITE}${CITY_PAGES_PATH}`]: JSON.stringify(conProveedores) };
    const fp = async (u: string) => ({ ok: u in site, status: u in site ? 200 : 404, text: async () => site[u] ?? "" });
    const r = await guidesForToday({ siteUrl: SITE, fetch: fp, existing: yaPublicadas });
    expect(r.ciudades.slice(0, 3)).toEqual(["ar/rosario", "es/sevilla", "es/barcelona"]);
    // Sin proveedores distintos de FREETOUR, el orden de REQ-10963 no cambia.
    const sin = await guidesForToday({ siteUrl: SITE, fetch: fc, existing: yaPublicadas });
    expect(sin.ciudades.slice(0, 2)).toEqual(["es/sevilla", "es/barcelona"]);
  });
});

// REQ-10969 (Opus 1-12-2026): el PR diario de guías #825 trajo la guía de Rosario y estos tests se rompieron porque leían guias.json real.
describe("REQ-10969: guidesForToday recibe las guías ya publicadas por parámetro", () => {
  it("REQ-10969: una ciudad con guía inyectada ya no es candidata y el conteo usa las inyectadas", async () => {
    const conRosario = [...yaPublicadas, ...loadGuides([sampleGuide({ pais: "ar", ciudad: "rosario", nombre: "Rosario", targetTerm: "guia de prueba de rosario" })])];
    const r = await guidesForToday({ siteUrl: SITE, fetch: fc, existing: conRosario });
    expect(r.ciudades).not.toContain("ar/rosario");
    expect(r.publicadas).toBe(3);
    const sinNinguna = await guidesForToday({ siteUrl: SITE, fetch: fc, existing: [] });
    expect(sinNinguna.ciudades).toContain("fr/paris");
    expect(sinNinguna.publicadas).toBe(0);
  });
});

// REQ-11115 (PO, 5-12-2026): el validador aplica la misma prioridad que el agente (REQ-10965): no pasa la guía de una
// ciudad sin proveedores distintos de FREETOUR mientras quede alguna ciudad con ellos sin guía y fuera de la entrada.
describe("REQ-11115: el validador de guías exige primero las ciudades con proveedores distintos de FREETOUR", () => {
  const bcn = sampleGuide({ pais: "es", ciudad: "barcelona", nombre: "Barcelona", targetTerm: "guia de prueba de barcelona" });
  const ros = sampleGuide({ pais: "ar", ciudad: "rosario", nombre: "Rosario", targetTerm: "guia de prueba de rosario" });
  const conProveedores = [...catalogo, { key: "es/barcelona", path: "/destinos/es/barcelona", tours: 110, indexed: false }].map((c) => ({ ...c, providerIds: c.key === "ar/rosario" ? ["tangol"] : [] }));
  const site: Record<string, string> = { ...conCatalogo, [`${SITE}${CITY_PAGES_PATH}`]: JSON.stringify(conProveedores), [`${SITE}/destinos/ar/rosario`]: "<h1>Rosario</h1>" };
  const fp = async (u: string) => ({ ok: u in site, status: u in site ? 200 : 404, text: async () => site[u] ?? "" });

  it("REQ-11115: Barcelona (solo FREETOUR) se rechaza mientras Rosario (Tangol) no tenga guía, y el motivo nombra a Rosario", async () => {
    const r = await validateGuidesAgainstSite([bcn], { siteUrl: SITE, fetch: fp, now, existing: [] });
    expect(r.ok).toBe(false);
    expect(r.ok ? "" : r.problems.join(" ")).toMatch(/ar\/rosario/);
  });
  it("REQ-11115: pasa si Rosario va en la misma entrada o ya tiene guía; y la guía de Rosario pasa sola", async () => {
    const juntas = await validateGuidesAgainstSite([ros, bcn], { siteUrl: SITE, fetch: fp, now, existing: [] });
    expect(juntas.ok ? [] : juntas.problems).toEqual([]);
    const yaTiene = await validateGuidesAgainstSite([bcn], { siteUrl: SITE, fetch: fp, now, existing: [ros as never] });
    expect(yaTiene.ok ? [] : yaTiene.problems).toEqual([]);
    const sola = await validateGuidesAgainstSite([ros], { siteUrl: SITE, fetch: fp, now, existing: [] });
    expect(sola.ok ? [] : sola.problems).toEqual([]);
  });
  it("REQ-11714: una ciudad con proveedor que ya está escrita en la reserva no frena a las demás; una que no está, sí", async () => {
    const enReserva = await validateGuidesAgainstSite([bcn], { siteUrl: SITE, fetch: fp, now, existing: [], reservadas: ["ar/rosario"] });
    expect(enReserva.ok ? [] : enReserva.problems).toEqual([]);
    const otra = await validateGuidesAgainstSite([bcn], { siteUrl: SITE, fetch: fp, now, existing: [], reservadas: ["pt/lisboa"] });
    expect(otra.ok ? "" : otra.problems.join(" ")).toMatch(/ar\/rosario/);
  });
  it("REQ-11115: sin catálogo (o sin proveedores distintos de FREETOUR) no se aplica, como antes", async () => {
    const ok = await validateGuidesAgainstSite([bcn], { siteUrl: SITE, fetch: fc, now, existing: [] });
    expect(ok.ok ? [] : ok.problems).toEqual([]);
  });
});

// REQ-11447 (coordinador, 13-12-2026): la elección del día salta las ciudades guardadas en la reserva (rama reserva/contenido).
describe("REQ-11447: la elección del día salta las ciudades de la reserva", () => {
  it("REQ-11447: una ciudad que está en la reserva no sale entre las del día", async () => {
    const sin = await guidesForToday({ siteUrl: SITE, fetch: fc, existing: yaPublicadas });
    expect(sin.ciudades[0]).toBe("es/sevilla");
    const con = await guidesForToday({ siteUrl: SITE, fetch: fc, existing: yaPublicadas, reservadas: ["es/sevilla"] });
    expect(con.ciudades).not.toContain("es/sevilla");
    expect(con.ciudades[0]).toBe("es/barcelona");
  });

  it("REQ-11447: lee la carpeta guias/ de la rama reserva/contenido; si GitHub no responde, devuelve null y avisa", async () => {
    const url = "https://api.github.com/repos/o/r/contents/guias?ref=reserva/contenido";
    const ok = async (u: string) => ({ ok: u === url, status: u === url ? 200 : 404, text: async () => JSON.stringify([{ name: "2026-12-13-ar-esquel.json" }, { name: "LEEME.md" }]) });
    expect(await reserveCitiesFromGitHub("o/r", ok)).toEqual(["ar/esquel"]);
    const log: string[] = [];
    const mal = async () => ({ ok: false, status: 503, text: async () => "" });
    expect(await reserveCitiesFromGitHub("o/r", mal, (l) => log.push(l))).toBeNull();
    expect(log.join(" ")).toMatch(/reserva/);
  });

  it("REQ-11447: sin credencial, un 404 no se toma como reserva vacía (repo privado): devuelve null y avisa", async () => {
    const no = async () => ({ ok: false, status: 404, text: async () => "" });
    const log: string[] = [];
    expect(await reserveCitiesFromGitHub("o/r", no, (l) => log.push(l), { autenticado: false })).toBeNull();
    expect(log.join(" ")).toMatch(/privado|credencial/);
    expect(await reserveCitiesFromGitHub("o/r", no, () => {}, { autenticado: true })).toEqual([]);
  });
});
