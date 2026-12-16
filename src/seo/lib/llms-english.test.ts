import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { llmsTxt, englishLlmsEntries } from "./robots";

const site = "https://travelpuzzle.com.mx";

// REQ-11282: como en Valor Proyectos (llms.txt con su sección «## English»), los asistentes de IA reciben también las
// páginas en inglés que el sitio ya publica e indexa (hreflang es/en).
describe("REQ-11282: llms.txt con las páginas en inglés", () => {
  it("REQ-11282: inicio, destinos y experiencias en inglés; traslados, blog y guías solo si existen en inglés", () => {
    expect(englishLlmsEntries({ siteUrl: `${site}/`, transfers: false, blog: false, guides: false })).toEqual([
      { name: "Home (English)", url: `${site}/en` },
      { name: "Destinations", url: `${site}/en/destinos` },
      { name: "Experiences", url: `${site}/en/tours` },
    ]);
    const all = englishLlmsEntries({ siteUrl: site, transfers: true, blog: true, guides: true }).map((e) => e.url);
    expect(all).toEqual([`${site}/en`, `${site}/en/destinos`, `${site}/en/tours`, `${site}/en/traslados`, `${site}/en/blog`, `${site}/en/guias`]);
  });

  it("REQ-11282: llms.txt agrega «## English» solo con entradas; sin ellas queda igual que hoy", () => {
    const base = llmsTxt({ siteUrl: site, destinations: [] });
    expect(llmsTxt({ siteUrl: site, destinations: [], english: [] })).toBe(base);
    const txt = llmsTxt({ siteUrl: site, destinations: [], english: englishLlmsEntries({ siteUrl: site, transfers: true, blog: false, guides: false }) });
    expect(txt).toContain(`## English\n\n- [Home (English)](${site}/en)`);
    expect(txt).toContain(`- [Transfers](${site}/en/traslados)`);
    expect(txt).not.toMatch(/freetour/i);
  });

  it("REQ-11282: /llms.txt pasa las páginas en inglés solo con LOCALE_URLS_ENABLED", () => {
    const src = readFileSync("src/app/llms.txt/route.ts", "utf8");
    expect(src).toContain("english: englishForLlms()");
    expect(readFileSync("src/site/server.ts", "utf8")).toMatch(/export function englishForLlms[\s\S]*localeUrlsEnabled/);
  });
});
