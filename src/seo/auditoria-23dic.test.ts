// Auditoría de SEO del código del 23-12-2026.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
const codigo = (f: string) => readFileSync(f, "utf8");

describe("auditoría de SEO del 23-12-2026", () => {
  it("REQ-11999: el layout no hereda og:url de la portada a las demás páginas", () => {
    const meta = codigo("src/app/layout.tsx").match(/export const metadata: Metadata = \{[\s\S]*?\n\};/)![0];
    expect(meta).toContain("openGraph");
    expect(meta).not.toMatch(/\burl: /);
  });
  it("REQ-12000: /viajes usa canonical, og:url y hreflang del idioma de la URL", () => {
    const p = codigo("src/app/viajes/[destino]/[slug]/page.tsx");
    expect(p).toMatch(/localeAlternates\(\{ siteUrl: siteUrl\(\), path, lang, langs: viajeLangs\(data\.trip\) \}\)/);
    expect(p).toContain("url: a.canonical");
  });
  it("REQ-12002: /events/{id} no se indexa y un id que no es de un evento es 404", async () => {
    const m = await import("@/app/events/[id]/page");
    expect(m.metadata.robots).toEqual({ index: false, follow: false });
    await expect(m.default({ params: Promise.resolve({ id: "zzz" }), searchParams: Promise.resolve({}) })).rejects.toThrow(/NOT_FOUND|404/);
  });
  it("REQ-12003: /reservar/{slug} no se indexa", async () => {
    expect((await import("@/app/reservar/[slug]/page")).metadata.robots).toEqual({ index: false, follow: false });
  });
});
