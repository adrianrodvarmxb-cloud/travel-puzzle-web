import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { POLICY } from "@/cache/edge";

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
  it("REQ-11412: los listados de /tours siguen en 5 min (filtros y búsqueda frescos)", () => {
    expect(POLICY.toursList.ttlSec).toBe(300);
  });
});
