import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { POLICY } from "@/cache/edge";

describe("REQ-11412: menos lecturas de D1 por rearmados de caché", () => {
  it("REQ-11412: el inicio se rearma cada 30 min (no cada 5)", () => {
    expect(POLICY.home.ttlSec).toBe(1800);
    expect(POLICY.home.staleSec).toBe(6 * 3600);
  });
  it("REQ-11412: el árbol de destinos usa su propia política de 30 min", () => {
    expect(POLICY.destinos).toEqual({ ttlSec: 1800, staleSec: 3600 });
    const src = readFileSync("src/destinations/server.ts", "utf8");
    expect(src).toMatch(/cacheKey\("destinos", parts\), POLICY\.destinos/);
  });
  it("REQ-11412: los listados de /tours siguen en 5 min (filtros y búsqueda frescos)", () => {
    expect(POLICY.toursList.ttlSec).toBe(300);
  });
});
