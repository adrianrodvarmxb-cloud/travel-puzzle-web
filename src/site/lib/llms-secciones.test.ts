// REQ-11918: llms.txt enlaza lo que existe con las banderas de producción, y nada con todo apagado. REQ-11920: orden de encabezados del blog.
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pilaresForLlms, seccionesForLlms } from "@/site/server";
import { leerFlags } from "./banderas";

afterEach(() => vi.unstubAllEnvs());

describe("REQ-11918: secciones y guías por destino de llms.txt", () => {
  it("REQ-11918: con las banderas publicadas salen traslados, guías de ciudad, ayuda y los pilares con entradas", () => {
    for (const [k, v] of Object.entries(leerFlags(JSON.parse(readFileSync("wrangler.jsonc", "utf8").match(/"FLAGS":\s*("(?:[^"\\]|\\.)*")/)![1])))) vi.stubEnv(k, v);
    vi.stubEnv("SITE_URL", "https://t.mx");
    expect(seccionesForLlms().map((s) => s.url)).toEqual(["https://t.mx/traslados", "https://t.mx/guias", "https://t.mx/ayuda"]);
    expect(pilaresForLlms().map((p) => p.url)).toContain("https://t.mx/blog/europa");
  });
  it("REQ-11918: con el blog apagado no hay guías por destino", () => {
    vi.stubEnv("BLOG_ENABLED", "false");
    expect(pilaresForLlms()).toEqual([]);
  });
});

it("REQ-11920: el índice del blog tiene un h2 antes de las tarjetas (h3)", () => {
  const src = readFileSync("src/app/blog/page.tsx", "utf8");
  expect(src.indexOf("<h2")).toBeGreaterThan(0);
  expect(src.indexOf("<h2")).toBeLessThan(src.indexOf("<PostCard"));
});

it("REQ-11922: la ficha de tour y la de viaje propio marcan su contenido con <main>", () => {
  for (const f of ["src/app/destinos/[pais]/[ciudad]/[slug]/page.tsx", "src/components/trips/TripFichaUnica.tsx"]) expect(readFileSync(f, "utf8")).toMatch(/<main className="tp-dark pt-8"[^]*?<FichaView[^]*?<\/main>/);
});
