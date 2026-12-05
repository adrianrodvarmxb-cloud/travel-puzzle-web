import { describe, it, expect } from "vitest";
import { sitemapLocs, pageProblems } from "./sitemap-audit";

const u = "https://travelpuzzle.com.mx/destinos/pe/cusco";
const html = (head: string) => `<!doctype html><html><head>${head}</head><body></body></html>`;

describe("REQ-11113: revisión de las URLs de los sitemaps publicados", () => {
  it("REQ-11113: lee los <loc> de un índice y de un urlset (con &amp; desescapado)", () => {
    expect(sitemapLocs('<sitemapindex><sitemap><loc>https://t.mx/a.xml</loc></sitemap><sitemap><loc>https://t.mx/b.xml</loc></sitemap></sitemapindex>')).toEqual(["https://t.mx/a.xml", "https://t.mx/b.xml"]);
    expect(sitemapLocs("<urlset><url><loc>https://t.mx/x?a=1&amp;b=2</loc><xhtml:link href=\"https://t.mx/en/x\"/></url></urlset>")).toEqual(["https://t.mx/x?a=1&b=2"]);
  });
  it("REQ-11113: 200, sin noindex y con canónica propia → sin problemas", () => {
    expect(pageProblems({ url: u, status: 200, xRobotsTag: null, html: html(`<link rel="canonical" href="${u}"/><meta name="robots" content="index, follow"/>`) })).toEqual([]);
  });
  it("REQ-11113: redirección, 404 o 500 → problema", () => {
    expect(pageProblems({ url: u, status: 301, xRobotsTag: null, html: "" })).toEqual(["responde 301"]);
    expect(pageProblems({ url: u, status: 404, xRobotsTag: null, html: "" })).toEqual(["responde 404"]);
  });
  it("REQ-11113: noindex en meta robots, en googlebot o en X-Robots-Tag → problema (así se detectan fichas de FREETOUR, REQ-831)", () => {
    expect(pageProblems({ url: u, status: 200, xRobotsTag: null, html: html(`<link rel="canonical" href="${u}"/><meta name="robots" content="noindex, follow"/>`) })).toEqual(["noindex (meta robots)"]);
    expect(pageProblems({ url: u, status: 200, xRobotsTag: null, html: html(`<link rel="canonical" href="${u}"/><meta content="noindex" name="googlebot"/>`) })).toEqual(["noindex (meta robots)"]);
    expect(pageProblems({ url: u, status: 200, xRobotsTag: "noindex", html: html(`<link rel="canonical" href="${u}"/>`) })).toEqual(["noindex (X-Robots-Tag)"]);
  });
  it("REQ-11113: canónica distinta de la URL del sitemap → problema; sin canónica, también", () => {
    expect(pageProblems({ url: u, status: 200, xRobotsTag: null, html: html(`<link href="https://travelpuzzle.com.mx/destinos/pe" rel="canonical"/>`) })).toEqual(["canónica distinta: https://travelpuzzle.com.mx/destinos/pe"]);
    expect(pageProblems({ url: u, status: 200, xRobotsTag: null, html: html("") })).toEqual(["sin canónica"]);
  });
});
