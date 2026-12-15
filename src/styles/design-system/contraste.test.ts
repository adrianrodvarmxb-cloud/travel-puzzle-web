import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// REQ-10641: contraste WCAG 2.1 AA (4.5:1 texto normal) de botones, menú, etiqueta naranja y días cerrados.
const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (rel: string) => readFileSync(join(root, rel), "utf8");
const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const token = (name: string) => {
  const m = read("styles/design-system/colors.css").match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`falta --${name}`);
  return m[1];
};
const tsx = (dir: string): string[] => readdirSync(join(root, dir)).flatMap((f) => {
  const rel = join(dir, f);
  if (statSync(join(root, rel)).isDirectory()) return f === "_legacy" ? [] : tsx(rel);
  return /\.tsx?$/.test(f) && !/\.test\./.test(f) ? [rel] : [];
});

describe("REQ-10641: contraste AA de botones y menú", () => {
  it("REQ-10641: el azul de los botones (y su hover) con texto blanco pasa 4.5:1", () => {
    expect(ratio("#ffffff", token("tp-cta-blue"))).toBeGreaterThanOrEqual(4.5);
    expect(ratio("#ffffff", token("tp-cta-blue-hover"))).toBeGreaterThanOrEqual(4.5);
    expect(read("app/globals.css")).toMatch(/--color-tp-cta:\s*var\(--tp-cta-blue\)/);
    expect(read("app/globals.css")).toMatch(/--color-tp-cta-hover:\s*var\(--tp-cta-blue-hover\)/);
  });
  it("REQ-10641: ningún componente pinta texto sobre el azul #008DFF sólido ni usa los hovers claros", () => {
    // Solo cuenta el azul sólido en una clase que también lleva texto blanco (la franja decorativa del correo no lleva texto).
    const clases = (f: string) => read(f).match(/className=(?:"[^"]*"|'[^']*'|\{`[^`]*`\})|= '[^']*'/g) ?? [];
    const malos = tsx("components").filter((f) => clases(f).some((c) =>
      (/bg-\[#008[dD][fF]{2}\](?!\/)/.test(c) && /text-white/.test(c)) || /hover:bg-\[#2EA0FF\]|hover:bg-\[#0077[dD]9\]/.test(c)));
    expect(malos).toEqual([]);
  });
  it("REQ-10641: la etiqueta/botón naranja con texto blanco pasa 4.5:1", () => {
    expect(ratio("#ffffff", token("tp-orange-cta"))).toBeGreaterThanOrEqual(4.5);
    expect(read("components/ui/Button.tsx")).toMatch(/accent: "bg-tp-orange-cta text-white/);
  });
  it("REQ-10641: los enlaces del menú superior van en blanco pleno sobre el azul (5.17:1)", () => {
    expect(ratio("#ffffff", token("tp-blue-primary"))).toBeGreaterThanOrEqual(4.5);
    expect(read("components/layout/Navbar.tsx")).not.toMatch(/text-white\/(60|80)/);
  });
  it("REQ-10641: los días cerrados del calendario siguen tachados pero legibles (muted-foreground sin transparencia)", () => {
    const cal = read("components/tours/one/ProviderDateCalendar.tsx");
    expect(cal).toContain("'text-muted-foreground line-through'");
    expect(cal).not.toContain("text-muted-foreground/30");
    expect(ratio(token("tp-gray-400"), "#161f3a")).toBeGreaterThanOrEqual(4.5);
    expect(ratio(token("tp-gray-500"), "#ffffff")).toBeGreaterThanOrEqual(4.5);
  });
});
