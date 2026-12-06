import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { origenPropio } from "./origen";

describe("REQ-11094: la moderación con sesión ADMIN exige Origin del propio sitio", () => {
  const site = "https://travelpuzzle.com.mx";
  it("REQ-11094: acepta el origen exacto del sitio", () => {
    expect(origenPropio("https://travelpuzzle.com.mx", site)).toBe(true);
    expect(origenPropio("https://travelpuzzle.com.mx", `${site}/`)).toBe(true);
  });
  it("REQ-11094: rechaza subdominios same-site, otros sitios, http y Origin ausente", () => {
    expect(origenPropio("https://pasarela.travelpuzzle.com.mx", site)).toBe(false);
    expect(origenPropio("https://evil.example", site)).toBe(false);
    expect(origenPropio("http://travelpuzzle.com.mx", site)).toBe(false);
    expect(origenPropio(null, site)).toBe(false);
    expect(origenPropio("https://travelpuzzle.com.mx", "")).toBe(false);
  });
  it("REQ-11094: la ruta solo pasa la sesión ADMIN si el origen es propio", () => {
    const src = readFileSync("src/app/api/reviews/moderate/route.ts", "utf8");
    expect(src).toMatch(/origenPropio\(request\.headers\.get\('origin'\)/);
  });
});
