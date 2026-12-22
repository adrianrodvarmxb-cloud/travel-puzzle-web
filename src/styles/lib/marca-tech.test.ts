import { readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";

// REQ-11603 (PO 18-12-2026 15:43 CDMX, con su guía «TP_color_tipo_Pantone»: «haz propuesta usando esta definicion y agregas
// el look tecnologico, trendy premium en las formas, fuente y algun otro efecto»; aprobada 15:47 «si me gusta»). Ola 1.
// Reemplaza a REQ-11602 (Aurora). Lufga es de pago: Urbanist (OFL) la sustituye hasta tener sus woff2 con licencia.
const read = (f: string) => readFileSync(f, "utf8");
const tok = (name: string) => read("src/styles/design-system/colors.css").match(new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6})`))?.[1] ?? "";

describe("REQ-11603: marca + look tech, ola 1", () => {
  it("REQ-11603: Urbanist (ligera 200 y seminegrita 600) es la fuente principal y la de títulos", () => {
    for (const w of [200, 400, 500, 600, 700]) expect(existsSync(`src/app/fonts/urbanist/urbanist-latin-${w}-normal.woff2`), String(w)).toBe(true);
    expect(read("src/app/layout.tsx")).toMatch(/variable: "--font-urbanist"/);
    expect(read("src/app/layout.tsx")).toMatch(/\$\{urbanist\.variable\}/);
    expect(read("src/styles/design-system/typography.css")).toMatch(/--tp-font-primary: var\(--font-urbanist\)/);
    expect(read("src/app/globals.css")).toMatch(/\.font-display \{ font-family: var\(--font-urbanist\)/);
  });
  it("REQ-11603: colores de la guía (Pantone 2727C, 7687C, 387C, 7597C) como tokens", () => {
    expect(tok("tp-marca-azul").toUpperCase()).toBe("#008DFF");
    expect(tok("tp-marca-indigo").toUpperCase()).toBe("#304A9F");
    expect(tok("tp-marca-lima").toUpperCase()).toBe("#EAF54F");
    expect(tok("tp-marca-rojo").toUpperCase()).toBe("#C12909");
  });
  it("REQ-11603: el botón de acción (accent) es el rojo de marca y pasa AA con blanco, también al pasar", () => {
    expect(tok("tp-orange-cta").toUpperCase()).toBe("#C12909");
    expect(contrastRatio("#FFFFFF", tok("tp-orange-cta"))).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio("#FFFFFF", tok("tp-orange-cta-hover"))).toBeGreaterThanOrEqual(4.5);
  });
  it("REQ-11603: el logotipo del menú copia el de marca: TRAVEL ligera en azul + PUZZLE seminegrita", () => {
    const logo = read("src/components/layout/PlatformTextLogo.tsx");
    expect(logo).toMatch(/layout === 'brand'/);
    expect(logo).toMatch(/font-extralight[^"]*text-\[#008DFF\][^"]*">TRAVEL/);
    expect(logo).toMatch(/font-semibold[^>]*>PUZZLE/);
    expect(read("src/components/layout/Navbar.tsx")).toMatch(/layout="brand"/);
    expect(contrastRatio("#008DFF", "#070D24")).toBeGreaterThanOrEqual(4.5);
  });
  it("REQ-11603: TRAVEL en #008DFF pasa AA sobre el cristal del menú aun con fondo blanco detrás (smoke @1366)", () => {
    const nav = read("src/components/layout/Navbar.tsx");
    // REQ-11772: el estado transparente (sobre la portada) no usa el azul; lo revisa el caso de abajo.
    const alphas = [...nav.replace(/data-\[clear=true\]:\S+/g, "").matchAll(/bg-\[#070D24\]\/(\d+)/g)].map((m) => Number(m[1]) / 100);
    expect(alphas.length).toBeGreaterThan(0);
    for (const a of alphas) {
      const hex = "#" + [7, 13, 36].map((v) => Math.round(v * a + 255 * (1 - a)).toString(16).padStart(2, "0")).join("");
      expect(contrastRatio("#008DFF", hex), `opacidad ${a}`).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("REQ-11772: transparente sobre la portada, TRAVEL va en blanco y pasa AA aun con foto blanca detrás", () => {
    const nav = read("src/components/layout/Navbar.tsx");
    expect(nav).toMatch(/onPhoto=\{clear\}/);
    const a = Number(nav.match(/data-\[clear=true\]:bg-\[#070D24\]\/(\d+)/)?.[1]) / 100;
    // Peor caso: píxel blanco, bajo el velo más claro de la portada (25 % de #0A1330) y el fondo del menú.
    const hex = "#" + [[10, 7], [19, 13], [48, 36]].map(([velo, menu]) => Math.round(menu * a + (velo * 0.25 + 255 * 0.75) * (1 - a)).toString(16).padStart(2, "0")).join("");
    expect(contrastRatio("#FFFFFF", hex)).toBeGreaterThanOrEqual(4.5);
  });
  it("REQ-11603: menú de cristal y tarjetas con borde fino y luz azul de marca al pasar", () => {
    expect(read("src/components/layout/Navbar.tsx")).toMatch(/<nav className="[^"]*backdrop-blur/);
    const css = read("src/app/globals.css");
    for (const k of ["standard", "showcase"]) {
      const rule = css.match(new RegExp(`\\.xc-card-${k} \\{([^}]*)\\}`))?.[1] ?? "";
      expect(rule, k).toMatch(/bg-\[#0F1D4E\]/);
      expect(rule, k).toMatch(/hover:shadow-\[[^\]]*rgba\(0,141,255/);
    }
    expect(css).not.toMatch(/--tp-aurora-from/); // la Aurora no se publica
  });
});
