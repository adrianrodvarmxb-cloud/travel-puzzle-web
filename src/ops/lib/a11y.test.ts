import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { A11Y_EN_AVISO, A11Y_TAGS, a11yVerdict } from "./a11y";

const v = (id: string, impact: string, n = 1) => ({ id, impact, nodes: Array.from({ length: n }, (_, i) => ({ target: [`#n${i}`] })) });

describe("REQ-10641: accesibilidad de la ficha en el humo", () => {
  it("REQ-10641: revisa WCAG 2.1 A y AA", () => {
    expect([...A11Y_TAGS]).toEqual(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]);
  });
  it("REQ-10641: critical y serious tumban el humo, con página, ancho y elementos", () => {
    const r = a11yVerdict("/viajes/x/y", 390, [v("label", "critical", 3), v("dlitem", "serious")]);
    expect(r.failures).toHaveLength(2);
    expect(r.failures[0]).toContain("@390 /viajes/x/y: label (critical, 3) #n0 | #n1 | #n2");
    expect(r.warnings).toEqual([]);
  });
  it("REQ-10641: moderate y minor no tumban ni avisan", () => {
    expect(a11yVerdict("/p", 1366, [v("region", "moderate"), v("x", "minor"), v("y", "")])).toEqual({ failures: [], warnings: [] });
  });
  it("REQ-10641: el contraste queda en aviso hasta el OK visual (no tumba el humo)", () => {
    expect(Object.keys(A11Y_EN_AVISO)).toEqual(["color-contrast"]);
    const r = a11yVerdict("/p", 1366, [v("color-contrast", "serious", 4)]);
    expect(r.failures).toEqual([]);
    expect(r.warnings[0]).toContain("color-contrast");
  });
  it("REQ-10641: el humo corre axe en las fichas a 390 y 1366 y suma sus fallas al veredicto", () => {
    const smoke = readFileSync("src/scripts/smoke.ts", "utf8");
    expect(smoke).toMatch(/axe-core/);
    expect(smoke).toMatch(/a11yVerdict\(/);
    expect(smoke).toMatch(/\.\.\.a11yFailures/);
  });
});
