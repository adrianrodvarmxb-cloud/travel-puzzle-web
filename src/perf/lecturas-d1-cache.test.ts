import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { POLICY } from "@/cache/edge";
import { KV_FAMILIES } from "@/cache/lib/tiered-l2";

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
  it("REQ-11412: el índice del catálogo de /tours se rearma cada 3 h (no cada 30 min) y la copia vencida sirve 1 día", () => {
    expect(POLICY.catalogo.ttlSec).toBe(3 * 3600);
    expect(POLICY.catalogo.staleSec).toBe(86400);
    const src = readFileSync("src/catalog/snapshot.ts", "utf8");
    expect(src).toMatch(/cacheKey\('catalog', [^\n]*POLICY\.catalogo/);
    expect(src).not.toMatch(/ttlSec: 1800/);
  });
  // Reporte de D1 del 16-12-2026 (run 49861235053): COUNT de tours activos (9,823 × 453 = 4.5 M) y GROUP BY por país
  // (9,818 × 309 = 3 M). Ninguno depende del idioma ni cambia fuera del sync diario.
  it("REQ-11412: el total de tours (metadata) se rearma cada 3 h y va a KV global", () => {
    expect(POLICY.metadata.ttlSec).toBe(3 * 3600);
    expect(POLICY.metadata.staleSec).toBe(86400);
    expect(KV_FAMILIES).toContain("tours-metadata");
  });
  it("REQ-11412: los países del filtro se cachean una sola vez (sin idioma) y van a KV global", () => {
    expect(KV_FAMILIES).toContain("countries");
    const src = readFileSync("src/actions/tours.ts", "utf8");
    expect(src).toMatch(/cacheKey\('countries', \{ v: 'iso-1265'/);
    expect(src).not.toMatch(/cacheKey\('countries', \{ language/);
  });
  // Reporte de D1 del 17-12-2026 (run 49991377645): candidatas del inicio 60,647 filas × 150 rearmados = 9.1 M/día con 30 min.
  it("REQ-11412: candidatas, cifras y geo del inicio (sin idioma, en KV) se rearman cada 3 h y la copia vencida sirve 1 día", () => {
    expect(POLICY.homeCatalogo.ttlSec).toBe(3 * 3600);
    expect(POLICY.homeCatalogo.staleSec).toBe(86400);
    const src = readFileSync("src/home/candidates-cache.ts", "utf8");
    for (const k of ["homeTourCandidates", "homeStats", "homeGeo"]) {
      expect(src).toMatch(new RegExp(`cacheKey\\("${k}"[^)]*\\), POLICY\\.homeCatalogo`));
      expect(KV_FAMILIES).toContain(k);
    }
  });
  it("REQ-11412: los listados de /tours siguen en 5 min (filtros y búsqueda frescos)", () => {
    expect(POLICY.toursList.ttlSec).toBe(300);
  });
});
