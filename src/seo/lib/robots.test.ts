import { describe, it, expect } from "vitest";
import { robotsTxt, llmsTxt, AI_SEARCH_BOTS } from "./robots";

describe("REQ-103: robots.txt para buscadores con IA", () => {
  it("REQ-103: permite OAI-SearchBot, ChatGPT-User, PerplexityBot, Claude-SearchBot y Claude-User", () => {
    expect(AI_SEARCH_BOTS).toEqual(["OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "Claude-SearchBot", "Claude-User"]);
    const r = robotsTxt({});
    for (const bot of AI_SEARCH_BOTS) expect(r).toContain(`User-agent: ${bot}\nAllow: /`);
    expect(r).toContain("User-agent: *\nAllow: /");
  });
  // REQ-11030 reemplaza en esta parte a REQ-103 («sin Disallow»): solo se bloquean rutas privadas o de API, nunca páginas de contenido.
  it("REQ-103 + REQ-089 + REQ-11030: no bloquea páginas de contenido (las ciudades en noindex tampoco van en robots)", () => {
    const r = robotsTxt({ sitemapUrl: "https://t.mx/sitemap-index.xml" });
    const dis = [...r.matchAll(/^Disallow:\s*(.+)$/gim)].map((m) => m[1].trim());
    for (const path of ["/", "/destinos/es/barcelona", "/destinos/pe/cusco/city-tour", "/la-primera-pieza", "/tours", "/viajes/peru/kuelap", "/guias", "/blog/x", "/_next/static/chunks/a.js", "/sitemap-index.xml"]) {
      expect(dis.some((d) => path.startsWith(d)), path).toBe(false);
    }
  });
  it("REQ-103: el Sitemap solo aparece cuando existe", () => {
    expect(robotsTxt({})).not.toContain("Sitemap:");
    expect(robotsTxt({ sitemapUrl: "https://t.mx/sitemap-index.xml" })).toContain("Sitemap: https://t.mx/sitemap-index.xml");
  });
});

describe("REQ-11030: robots.txt bloquea rutas privadas y de API", () => {
  const PRIVADAS = ["/api/", "/admin/", "/mi-cuenta", "/reserva/", "/reservar", "/arma-tu-viaje", "/events/"];
  it("REQ-11030: cada grupo (* y bots de IA) lleva Disallow de /api/, /admin/, /mi-cuenta, /reserva/, /reservar, /arma-tu-viaje y /events/", () => {
    const r = robotsTxt({ sitemapUrl: "https://t.mx/sitemap-index.xml" });
    const groups = r.trim().split(/\n\s*\n/).filter((g) => /^User-agent:/m.test(g));
    expect(groups).toHaveLength(1 + AI_SEARCH_BOTS.length);
    for (const g of groups) for (const p of PRIVADAS) expect(g).toContain(`\nDisallow: ${p}`);
  });
  it("REQ-11030: no bloquea /_next/static ni el Sitemap", () => {
    const r = robotsTxt({ sitemapUrl: "https://t.mx/sitemap-index.xml" });
    expect(r).not.toMatch(/Disallow:\s*\/_next/);
    expect(r).not.toMatch(/Disallow:\s*\/\s*$/m);
    expect(r).toContain("Sitemap: https://t.mx/sitemap-index.xml");
  });
});

describe("REQ-103: llms.txt", () => {
  const destinations = [{ name: "Perú", url: "https://t.mx/destinos/peru" }, { name: "China", url: "https://t.mx/destinos/china" }];
  it("REQ-103: menciona La Primera Pieza y los destinos", () => {
    const l = llmsTxt({ siteUrl: "https://t.mx", destinations });
    expect(l.startsWith("# Travel Puzzle\n")).toBe(true);
    expect(l).toContain("[La Primera Pieza](https://t.mx/la-primera-pieza)");
    expect(l).toContain("[Perú](https://t.mx/destinos/peru)");
    expect(l).toContain("[China](https://t.mx/destinos/china)");
  });
  it("REQ-103: sin destinos con página todavía, no inventa la sección", () => {
    expect(llmsTxt({ siteUrl: "https://t.mx", destinations: [] })).not.toContain("## Destinos");
  });
  it("REQ-103: no copia ni nombra a FREETOUR", () => {
    expect(llmsTxt({ siteUrl: "https://t.mx", destinations })).not.toMatch(/freetour/i);
  });
});
