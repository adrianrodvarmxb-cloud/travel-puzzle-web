import { describe, it, expect } from "vitest";
import { seoRedirectRules } from "./redirects";
import nextConfig from "../../../next.config";

describe("REQ-11098: /sitemap.xml lleva al índice de sitemaps", () => {
  it("REQ-11098: la regla manda /sitemap.xml a /sitemap-index.xml con 301 (permanente, sin 308)", () => {
    const rule = seoRedirectRules().find((r) => r.source === "/sitemap.xml");
    expect(rule).toEqual({ source: "/sitemap.xml", destination: "/sitemap-index.xml", statusCode: 301 });
  });

  it("REQ-11098: next.config aplica la regla", async () => {
    const rules = await nextConfig.redirects!();
    expect(rules).toEqual(expect.arrayContaining(seoRedirectRules()));
  });

  it("REQ-11797: las rutas del sitio anterior llevan a su página de hoy con 301", () => {
    const a = (s: string) => seoRedirectRules().find((r) => r.source === s);
    expect(a("/home")).toMatchObject({ destination: "/", statusCode: 301 });
    expect(a("/esp/argentina/:path*")).toMatchObject({ destination: "/destinos/ar", statusCode: 301 });
  });

  it("REQ-11098: no toca los sitemaps que ya existen", () => {
    const sources = seoRedirectRules().map((r) => r.source);
    for (const s of ["/sitemap-index.xml", "/sitemap-paginas.xml", "/sitemap-destinos.xml", "/sitemap-viajes.xml"]) {
      expect(sources).not.toContain(s);
    }
  });
});
