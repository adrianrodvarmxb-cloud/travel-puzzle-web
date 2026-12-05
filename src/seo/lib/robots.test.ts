import { describe, it, expect } from "vitest";
import { robotsTxt, llmsTxt, AI_SEARCH_BOTS } from "./robots";

describe("REQ-103: robots.txt para buscadores con IA", () => {
  it("REQ-103: permite OAI-SearchBot, ChatGPT-User, PerplexityBot, Claude-SearchBot y Claude-User", () => {
    expect(AI_SEARCH_BOTS).toEqual(["OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "Claude-SearchBot", "Claude-User"]);
    const r = robotsTxt({});
    for (const bot of AI_SEARCH_BOTS) expect(r).toContain(`User-agent: ${bot}\nAllow: /`);
    expect(r).toContain("User-agent: *\nAllow: /");
  });
  // REQ-11030 reemplaza la regla «sin Disallow» de REQ-103 (PO, 5-12-2026: «Como los referentes»): solo se bloquea lo
  // técnico, la cuenta, las confirmaciones, el paso de reserva, el carrito y los parámetros de seguimiento.
  it("REQ-11030 + REQ-089: las ciudades en noindex y las fichas no van en robots", () => {
    const r = robotsTxt({ sitemapUrl: "https://t.mx/sitemap-index.xml" });
    for (const p of ["/destinos", "/tours", "/blog", "/guias", "/la-primera-pieza"]) expect(r).not.toMatch(new RegExp(`^Disallow: ${p}`, "m"));
  });
  it("REQ-103: el Sitemap solo aparece cuando existe", () => {
    expect(robotsTxt({})).not.toContain("Sitemap:");
    expect(robotsTxt({ sitemapUrl: "https://t.mx/sitemap-index.xml" })).toContain("Sitemap: https://t.mx/sitemap-index.xml");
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

describe("REQ-11030: robots.txt como los referentes (Civitatis, GetYourGuide, Viator)", () => {
  const r = robotsTxt({});
  const groups = r.split(/\n\s*\n/);
  it("REQ-11030: cada grupo (Google y buscadores de IA) bloquea lo técnico, la cuenta, las confirmaciones, el paso de reserva y el carrito", () => {
    for (const g of groups) for (const p of ["/api/", "/admin/", "/mi-cuenta", "/reserva/", "/reservar", "/events/", "/arma-tu-viaje"]) expect(g).toContain(`Disallow: ${p}`);
  });
  it("REQ-11030: también con el prefijo de idioma", () => {
    expect(r).toContain("Disallow: /en/mi-cuenta");
    expect(r).toContain("Disallow: /en/reservar");
  });
  it("REQ-11030: bloquea los parámetros de seguimiento", () => {
    for (const q of ["utm_", "gclid=", "fbclid="]) expect(r).toContain(`Disallow: /*?*${q}`);
  });
});
