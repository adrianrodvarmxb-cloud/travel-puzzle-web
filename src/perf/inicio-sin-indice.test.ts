import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { L1_LIMITS } from "@/cache/lib/l1-limits";
import { KV_FAMILIES } from "@/cache/lib/tiered-l2";

/**
 * REQ-11249 (11-12-2026): el inicio murió por memoria («Worker exceeded memory limit», 503 en `/` y `/en`) porque armaba
 * el índice completo del catálogo solo para un número. Estas pruebas impiden que vuelva a cargarlo.
 */
describe("REQ-11249: el inicio no arma el índice del catálogo", () => {
  const page = readFileSync("src/app/page.tsx", "utf8");
  const snapshot = readFileSync("src/catalog/snapshot.ts", "utf8");

  it("REQ-11249: src/app/page.tsx no llama a loadCatalog; pide solo el total con loadCatalogTotal", () => {
    expect(page).not.toMatch(/\bloadCatalog\(/);
    expect(page).toContain("loadCatalogTotal(lang, taxonomyFiltersEnabled(env))");
  });

  it("REQ-11249: el total vive en su propia familia (no en `catalog`, que tiene tope de 1 en L1) y va a KV", () => {
    expect(snapshot).toMatch(/cacheKey\('catalogTotal'/);
    expect(KV_FAMILIES).toContain("catalogTotal");
    expect(L1_LIMITS.catalogTotal).toBeUndefined();
  });

  it("REQ-11249: el total se sirve de la copia y se rearma en segundo plano (swr) con copia de hasta 7 días", () => {
    const fn = snapshot.slice(snapshot.indexOf("export function loadCatalogTotal"));
    expect(fn).toContain("{ swr: true }");
    expect(fn).toContain("staleSec: 7 * 86400");
  });
});
