import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { TEXT_FILE_CACHE } from "./text-cache";

const leer = (p: string) => readFileSync(p, "utf8");

describe("REQ-11042: robots, sitemaps, llms y og.jpg con caché del navegador", () => {
  it("REQ-11042: el valor es 1 h en el navegador con renovación en segundo plano de 1 día", () => {
    expect(TEXT_FILE_CACHE).toBe("public, max-age=3600, stale-while-revalidate=86400");
  });
  it("REQ-11042: robots.txt, llms.txt, los sitemaps comunes y el de páginas lo usan", () => {
    for (const f of ["src/app/robots.txt/route.ts", "src/app/llms.txt/route.ts", "src/destinations/sitemaps.ts", "src/app/sitemap-paginas.xml/route.ts"])
      expect(leer(f), f).toMatch(/TEXT_FILE_CACHE/);
  });
  it("REQ-11042: /og*.jpg tiene caché larga en public/_headers", () => {
    expect(leer("public/_headers")).toMatch(/\/og\*\.jpg\n\s+Cache-Control: public, max-age=2592000, stale-while-revalidate=86400/);
  });
});
