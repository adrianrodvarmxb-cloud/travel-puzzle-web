import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { POLICY } from "@/cache/edge";
import { KV_FAMILIES, LEASE_FAMILIES } from "@/cache/lib/tiered-l2";

describe("REQ-11412: menos lecturas de D1 por rearmados de caché", () => {
  it("REQ-11412: el inicio se rearma cada 30 min (no cada 5)", () => {
    expect(POLICY.home.ttlSec).toBe(1800);
    expect(POLICY.home.staleSec).toBe(6 * 3600);
  });
  // REQ-11454 reemplaza los 30 min del árbol de destinos de REQ-11412 (reporte de D1 del 15-12: 37,589 filas × 242 = 9.1 M/día).
  it("REQ-11454: el árbol de destinos se rearma cada 3 h (no cada 30 min)", () => {
    expect(POLICY.destinos.ttlSec).toBe(3 * 3600);
    expect(POLICY.destinos.staleSec).toBeGreaterThanOrEqual(3600);
    const src = readFileSync("src/destinations/server.ts", "utf8");
    expect(src).toMatch(/cacheKey\("destinos", parts\), POLICY\.destinos/);
  });
  it("REQ-11412: el índice del catálogo de /tours se rearma una vez al día y la copia vencida sirve 1 día", () => {
    expect(POLICY.catalogo.ttlSec).toBe(86400); // REQ-11454: una vez al día (PO, 20-12-2026)
    expect(POLICY.catalogo.staleSec).toBe(86400);
    const src = readFileSync("src/catalog/snapshot.ts", "utf8");
    expect(src).toMatch(/cacheKey\('catalog', [^\n]*POLICY\.catalogo/);
    expect(src).not.toMatch(/ttlSec: 1800/);
  });
  // Reporte de D1 del 16-12-2026 (run 49861235053): COUNT de tours activos (9,823 × 453 = 4.5 M) y GROUP BY por país
  // (9,818 × 309 = 3 M). Ninguno depende del idioma ni cambia fuera del sync diario.
  it("REQ-11412: el total de tours (metadata) se rearma una vez al día y va a KV global", () => {
    expect(POLICY.metadata.ttlSec).toBe(86400); // REQ-11454: una vez al día (PO, 20-12-2026)
    expect(POLICY.metadata.staleSec).toBe(86400);
    expect(KV_FAMILIES).toContain("tours-metadata");
  });
  it("REQ-11412: los países del filtro se cachean una sola vez (sin idioma) y van a KV global", () => {
    expect(KV_FAMILIES).toContain("countries");
    const src = readFileSync("src/actions/tours.ts", "utf8");
    expect(src).toMatch(/cacheKey\('countries', \{ v: 'iso-1265'/);
    expect(src).not.toMatch(/cacheKey\('countries', \{ language/);
    // REQ-11454 (reporte del 21-12-2026: 39 rearmados × 9,844 filas): una vez al día, con candado y copia vencida mientras tanto
    expect(src).toMatch(/cacheKey\('countries', [^\n]*POLICY\.catalogo[^\n]*swr: true/);
    expect(LEASE_FAMILIES).toContain("countries");
  });
  // Reporte de D1 del 17-12-2026 (run 49991377645): candidatas del inicio 60,647 filas × 150 rearmados = 9.1 M/día con 30 min.
  it("REQ-11412: candidatas, cifras y geo del inicio (sin idioma, en KV) se rearman una vez al día y la copia vencida sirve 1 día", () => {
    expect(POLICY.homeCatalogo.ttlSec).toBe(86400); // REQ-11454: una vez al día (PO, 20-12-2026)
    expect(POLICY.homeCatalogo.staleSec).toBe(86400);
    const src = readFileSync("src/home/candidates-cache.ts", "utf8");
    for (const k of ["homeTourCandidates", "homeStats", "homeGeo"]) {
      expect(src).toMatch(new RegExp(`cacheKey\\("${k}"[^)]*\\), POLICY\\.homeCatalogo`));
      expect(KV_FAMILIES).toContain(k);
    }
  });
  // Reporte de D1 del 17-12-2026 (run 50067639290): Trip + Agency de las ciudades de Big Bus, 6,042 lecturas × 558 filas sin caché.
  it("REQ-11454: las ciudades de los complementos se cachean 3 h, como el árbol de destinos (sin idioma, en KV) en las 3 páginas que las leen", () => {
    expect(POLICY.companionCities.ttlSec).toBe(POLICY.destinos.ttlSec);
    expect(KV_FAMILIES).toContain("providerCities");
    expect(readFileSync("src/companions/cities-cache.ts", "utf8")).toMatch(/cacheKey\("providerCities"[^)]*\), POLICY\.companionCities/);
    for (const p of ["src/app/destinos/[pais]/[ciudad]/page.tsx", "src/app/traslados/page.tsx", "src/app/arma-tu-viaje/page.tsx"]) {
      expect(readFileSync(p, "utf8")).toMatch(/providerCities\(db, e\.provider, providerCitiesMemo\)/);
    }
  });
  // Reporte de D1 del 19-12-2026 (run 50489204913): la búsqueda FTS (`SELECT "tourId" FROM "TourSearch" … MATCH`) leía
  // 12,127 filas × 909 al día = 11 M con 5 min. El índice solo se rehace con el sync diario: los ids se guardan 3 h.
  it("REQ-11454: los ids de la búsqueda FTS se guardan 1 día (el índice solo cambia con el sync diario)", () => {
    expect(POLICY.busqueda.ttlSec).toBe(86400); // REQ-11454: una vez al día (PO, 20-12-2026)
    expect(POLICY.busqueda.staleSec).toBe(86400);
    const src = readFileSync("src/search/ranked.ts", "utf8");
    expect(src).toMatch(/cacheKey\("fts"[^\n]*POLICY\.busqueda/);
    expect(src).not.toMatch(/POLICY\.toursList/);
  });
  // Reporte de D1 del 19-12-2026 (run 50587607436): `SELECT id, code FROM Country` de /tours, 188 filas × 1,734 al día.
  it("REQ-11454: los códigos de país de las tarjetas de viajes de /tours se cachean (no se leen en cada visita)", () => {
    const src = readFileSync("src/app/tours/page.tsx", "utf8");
    expect(src).toMatch(/cached\(cacheKey\('countryCodes', \{ v: 1 \}\), POLICY\.countries, \(\) => getPrisma\(\)\.country\.findMany/);
  });
  // REQ-11454 (PO, 20-12-2026, tarjeta «Una vez al día»): las cachés que solo cambian con el sync diario del catálogo se
  // rearman una vez al día; el árbol de destinos incluye los viajes propios y se queda en 3 h.
  it("REQ-11454: catálogo, cifras e inicio, búsqueda y total se rearman una vez al día; destinos (con viajes) sigue en 3 h", () => {
    for (const p of [POLICY.catalogo, POLICY.homeCatalogo, POLICY.busqueda, POLICY.metadata]) {
      expect(p.ttlSec).toBe(86400);
      expect(p.staleSec).toBeGreaterThanOrEqual(86400);
    }
    expect(POLICY.destinos.ttlSec).toBe(3 * 3600);
    expect(POLICY.ownTrip.ttlSec).toBe(120);
  });
  it("REQ-11412: los listados de /tours siguen en 5 min (filtros y búsqueda frescos)", () => {
    expect(POLICY.toursList.ttlSec).toBe(300);
  });
});

// Reporte por minuto del 22-12-2026 (run 51217353741): cada familia de KV corresponde a una llave que el código usa de verdad.
describe("REQ-11454: las listas cortas de los crons y de las páginas comparten la copia de KV", () => {
  it.each([
    ["ciudadesDeViaje", "src/destinations/lib/ciudades-de-cache.ts"], ["viajes-sitemap", "src/destinations/server.ts"],
    ["countryCodes", "src/app/tours/page.tsx"], ["traduccionesPendientes", "src/traducciones/deps.ts"], ["tablaPractica", "src/traducciones/deps.ts"],
    ["viajesPublicados", "src/traducciones/deps.ts"], ["descripcionesPendientes", "src/seo/descripciones-deps.ts"], ["tablaDescripciones", "src/seo/descripciones-deps.ts"],
    ["descripcionesLargasPendientes", "src/seo/descripcion-larga-deps.ts"], ["reviewsStale", "src/reviews/service.ts"],
  ])("REQ-11454: %s", (family, file) => {
    expect(KV_FAMILIES).toContain(family);
    expect(readFileSync(file, "utf8")).toMatch(new RegExp(`["']${family}[?"']`));
  });
});
