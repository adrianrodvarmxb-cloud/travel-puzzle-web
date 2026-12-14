import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { A11Y_TAGS, CONTRASTES_EN_AVISO, a11yVerdict } from "./a11y";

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
  it("REQ-10641: solo los contrastes conocidos quedan en aviso; un contraste nuevo tumba el humo", () => {
    const node = (fg: string, bg: string, id: string) => ({ target: [id], any: [{ data: { fgColor: fg, bgColor: bg } }] });
    const enAviso = { "#ffffff on #008dff": "botón azul con texto blanco (3.35:1)" };
    const r = a11yVerdict("/p", 1366, [{ id: "color-contrast", impact: "serious", nodes: [node("#FFFFFF", "#008DFF", "#azul"), node("#777777", "#ffffff", "#nuevo")] }], enAviso);
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]).toContain("#azul");
    expect(r.failures).toHaveLength(1);
    expect(r.failures[0]).toContain("color-contrast (serious, 1) #nuevo");
    const sinDatos = a11yVerdict("/p", 390, [{ id: "color-contrast", impact: "serious", nodes: [{ target: ["#x"] }] }], enAviso);
    expect(sinDatos.failures).toHaveLength(1);
  });
  it("REQ-10641: el humo corre axe en las fichas de cada ancho (390 y 1366) y suma sus fallas al veredicto", () => {
    const smoke = readFileSync(fileURLToPath(new URL("../../scripts/smoke.ts", import.meta.url)), "utf8");
    expect(smoke).toMatch(/axe-core\/axe\.min\.js/);
    // El bloque de axe vive dentro del ciclo de los dos anchos, después de cargar cada página.
    const loop = smoke.slice(smoke.indexOf("for (const [viewport, opts] of [[390,"), smoke.indexOf("await browser.close();"));
    expect(loop).toMatch(/\[1366, \{ viewport: \{ width: 1366/);
    expect(loop).toMatch(/a11yVerdict\(path, viewport, violations\)/);
    expect(smoke).toMatch(/smokeVerdict\(results, \[[^\]]*\.\.\.a11yFailures\]\)/);
  });
  it("REQ-10641: con el contraste arreglado (OK visual del PO pendiente en el PR) ya no queda ningún par en aviso; el azul de antes tumba el humo", () => {
    expect(CONTRASTES_EN_AVISO).toEqual({});
    const r = a11yVerdict("/p", 390, [{ id: "color-contrast", impact: "serious", nodes: [{ target: ["#azul"], any: [{ data: { fgColor: "#ffffff", bgColor: "#008dff" } }] }] }]);
    expect(r.failures).toHaveLength(1);
    expect(r.warnings).toEqual([]);
  });
});
