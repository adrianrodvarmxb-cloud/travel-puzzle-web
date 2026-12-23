// Auditoría de SEO del código del 23-12-2026.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { paginaCanonica } from "@/tours/lib/pagina-canonica";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
const codigo = (f: string) => readFileSync(f, "utf8");

describe("auditoría de SEO del 23-12-2026", () => {
  it("REQ-12000: /viajes usa canonical, og:url y hreflang del idioma de la URL", () => {
    const p = codigo("src/app/viajes/[destino]/[slug]/page.tsx");
    expect(p).toMatch(/localeAlternates\(\{ siteUrl: siteUrl\(\), path, lang, langs: viajeLangs\(data\.trip\) \}\)/);
    expect(p).toContain("url: a.canonical");
  });
  it("REQ-12001: la página 2 de /tours es su propia canonical; con filtro o en la primera, no", () => {
    const n = (q: string) => paginaCanonica(new URLSearchParams(q));
    expect([n("page=3"), n("page=1"), n(""), n("page=3&search=x"), n("page=abc")]).toEqual([3, null, null, null, null]);
  });
  it("REQ-12003: /reservar/{slug} no se indexa", async () => {
    expect((await import("@/app/reservar/[slug]/page")).metadata.robots).toEqual({ index: false, follow: false });
  });
});
