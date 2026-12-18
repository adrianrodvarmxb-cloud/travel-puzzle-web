import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";

// REQ-11602 (PO 18-12-2026 12:47 CDMX: «dale un shine para que se vea más tecnológica, trendy, premium, sofisticada»),
// dirección A «Aurora: cristal y luz»: menú de cristal, botón principal en degradado con luz y tarjetas con brillo.
const read = (f: string) => readFileSync(f, "utf8");
const tok = (name: string) => read("src/styles/design-system/colors.css").match(new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6})`))?.[1] ?? "";

describe("REQ-11602: shine Aurora", () => {
  it("REQ-11602: el degradado del botón principal pasa AA con texto blanco en sus dos extremos", () => {
    for (const t of ["tp-aurora-from", "tp-aurora-to"]) {
      expect(tok(t), t).toMatch(/^#/);
      expect(contrastRatio("#FFFFFF", tok(t)), t).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("REQ-11602: bg-tp-cta pinta el degradado con luz y conserva el color sólido de respaldo", () => {
    const css = read("src/app/globals.css");
    expect(css).toMatch(/\.bg-tp-cta\s*\{[^}]*background-image:\s*linear-gradient\(135deg,\s*var\(--tp-aurora-from\),\s*var\(--tp-aurora-to\)\)/);
    expect(css).toMatch(/\.bg-tp-cta\s*\{[^}]*box-shadow:/);
  });
  it("REQ-11602: el menú es de cristal oscuro (no la barra azul sólida)", () => {
    const nav = read("src/components/layout/Navbar.tsx");
    expect(nav).not.toMatch(/<nav className="[^"]*bg-tp-blue-primary/);
    expect(nav).toMatch(/<nav className="[^"]*backdrop-blur/);
  });
  it("REQ-11602: las tarjetas llevan fondo de cristal y brillo azul-violeta al pasar", () => {
    const css = read("src/app/globals.css");
    for (const k of ["standard", "showcase"]) {
      const rule = css.match(new RegExp(`\\.xc-card-${k} \\{([^}]*)\\}`))?.[1] ?? "";
      expect(rule, k).toMatch(/bg-\[linear-gradient/);
      expect(rule, k).toMatch(/hover:shadow-\[[^\]]*rgba\(109,40,217/);
    }
  });
});
