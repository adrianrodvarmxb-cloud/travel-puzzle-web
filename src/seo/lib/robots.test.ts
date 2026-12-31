import { describe, it, expect } from "vitest";
import { robotsTxt, llmsTxt, AI_SEARCH_BOTS, LINK_PREVIEW_BOTS, PERSONA_BOTS } from "./robots";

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
  // REQ-11218 (hallazgo de la revisión SEO del 17-12-2026, frente #1122): con costo primero también en llms.txt.
  it("REQ-11218: la presentación y las secciones nombran primero lo con costo y los free tours al final", () => {
    const l = llmsTxt({ siteUrl: "https://t.mx", destinations });
    const intro = l.split("\n").find((x) => x.startsWith("> "))!;
    expect(intro.indexOf("tours")).toBeLessThan(intro.indexOf("free tours"));
    expect(intro.indexOf("traslados")).toBeLessThan(intro.indexOf("free tours"));
    const sec = l.slice(l.indexOf("## Secciones"));
    expect(sec.indexOf("[Destinos]")).toBeLessThan(sec.indexOf("[La Primera Pieza]"));
    expect(sec.indexOf("(https://t.mx/tours)")).toBeLessThan(sec.indexOf("[La Primera Pieza]"));
    expect(sec.slice(sec.indexOf("[Destinos]")).split("\n")[0]).toMatch(/tours, traslados y free tours/);
  });
  it("REQ-11918: suma traslados, guías de ciudad, ayuda y las guías por destino; sin ellas no aparece la sección", () => {
    const l = llmsTxt({ siteUrl: "https://t.mx", destinations, secciones: [{ name: "Traslados", url: "https://t.mx/traslados" }], pilares: [{ name: "Viajar a Perú desde México", url: "https://t.mx/blog/peru" }], blog: [{ name: "X", url: "https://t.mx/blog/peru/x" }] });
    expect(l.slice(l.indexOf("## Secciones"), l.indexOf("## Destinos"))).toContain("- [Traslados](https://t.mx/traslados)");
    expect(l).toContain("## Guías para planear\n\n- [Viajar a Perú desde México](https://t.mx/blog/peru)");
    expect(l.indexOf("## Guías para planear")).toBeLessThan(l.indexOf("## Blog"));
    expect(llmsTxt({ siteUrl: "https://t.mx", destinations })).not.toContain("Guías para planear");
  });
  // REQ-11250: la explicación definida del free tour se conserva.
  it("REQ-11250: La Primera Pieza conserva la explicación definida del free tour", () => {
    expect(llmsTxt({ siteUrl: "https://t.mx", destinations })).toContain("reservas sin pagar y al final");
  });
});

describe("REQ-11030: robots.txt como los referentes (Civitatis, GetYourGuide, Viator)", () => {
  const r = robotsTxt({});
  const groups = r.split(/\n\s*\n/);
  it("REQ-11030: cada grupo (Google y buscadores de IA) bloquea lo técnico, la cuenta, las confirmaciones, el paso de reserva y el carrito", () => {
    for (const g of groups) for (const p of ["/api/", "/admin/", "/mi-cuenta", "/reserva/", "/reservar", "/events/", "/arma-tu-viaje", "/itinerario/" /* REQ-12281 */]) expect(g).toContain(`Disallow: ${p}`);
  });
  it("REQ-11030: también con el prefijo de idioma", () => {
    expect(r).toContain("Disallow: /en/mi-cuenta");
    expect(r).toContain("Disallow: /en/reservar");
  });
  it("REQ-11030: bloquea los parámetros de seguimiento", () => {
    for (const q of ["utm_", "gclid=", "fbclid="]) expect(r).toContain(`Disallow: /*?*${q}`);
  });
});

// INC-038: Facebook armaba la tarjeta sin imagen porque los posts llevan utm y robots.txt los bloqueaba (6–16 dic 2026).
describe("REQ-11467: los lectores de vista previa sí leen enlaces con utm, gclid y fbclid", () => {
  const r = robotsTxt({ sitemapUrl: "https://t.mx/sitemap-index.xml" });
  const groups = r.split(/\n\s*\n/);
  const previa = groups.find((g) => g.includes("User-agent: facebookexternalhit"))!;
  it("REQ-11467: facebookexternalhit, WhatsApp, LinkedInBot y Twitterbot tienen su propio grupo", () => {
    for (const bot of ["facebookexternalhit", "Facebot", "WhatsApp", "LinkedInBot", "Twitterbot"]) expect(LINK_PREVIEW_BOTS).toContain(bot);
    for (const bot of LINK_PREVIEW_BOTS) expect(previa).toContain(`User-agent: ${bot}`);
  });
  it("REQ-11467: ese grupo no bloquea los parámetros de seguimiento, pero sí lo técnico y la cuenta", () => {
    expect(previa).not.toMatch(/utm_|gclid|fbclid/);
    for (const p of ["/api/", "/admin/", "/mi-cuenta", "/reservar"]) expect(previa).toContain(`Disallow: ${p}`);
    expect(previa).toContain("Allow: /");
  });
  it("REQ-11467: Google y los buscadores de IA siguen sin indexar URL con utm (REQ-11030 intacto)", () => {
    const indexan = groups.filter((g) => g !== previa && g.startsWith("User-agent") && !PERSONA_BOTS.some((b) => g.includes(`User-agent: ${b}\n`)));
    expect(indexan.length).toBe(4);
    for (const g of indexan) expect(g).toContain("Disallow: /*?*utm_");
  });
  it("REQ-11741: ChatGPT-User y Claude-User leen enlaces con utm, sin abrir la cuenta ni la API", () => {
    for (const b of PERSONA_BOTS) {
      const g = groups.find((x) => x.startsWith(`User-agent: ${b}\n`))!;
      expect(g).not.toMatch(/utm_|gclid|fbclid/);
      for (const p of ["/api/", "/admin/", "/mi-cuenta", "/reservar"]) expect(g).toContain(`Disallow: ${p}`);
    }
  });
});

describe("REQ-11754: llms.txt completo", () => {
  it("REQ-12462: enlaza el índice de mapas, sin pasar por la redirección de /sitemap.xml", () => {
    expect(llmsTxt({ siteUrl: "https://t.mx", destinations: [] })).not.toContain("/sitemap.xml");
  });
  it("REQ-11754: enlaza las regiones y el mapa del sitio", () => {
    const l = llmsTxt({ siteUrl: "https://t.mx", destinations: [], regions: [{ name: "Viajes a Europa", url: "https://t.mx/destinos/europa" }] });
    expect(l).toContain("## Regiones");
    expect(l).toContain("(https://t.mx/destinos/europa)");
    expect(l).toContain("(https://t.mx/sitemap-index.xml)");
  });
});
