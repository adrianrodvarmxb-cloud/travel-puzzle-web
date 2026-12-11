import { describe, it, expect } from "vitest";
import { readFileSync, statSync } from "node:fs";
import { LOGO_VIDEO, LOGO_POSTER, LOGO_MAX_BYTES } from "./logo";

describe("REQ-11060: logo animado más ligero y descargado después", () => {
  it("REQ-11060: el video del logo pesa ≤ 40 KB y el cuadro inicial ≤ 5 KB", () => {
    expect(statSync(`public${LOGO_VIDEO}`).size).toBeLessThanOrEqual(LOGO_MAX_BYTES);
    expect(statSync(`public${LOGO_POSTER}`).size).toBeLessThanOrEqual(5 * 1024);
  });
  it("REQ-11060: Logo.tsx pinta primero el cuadro fijo y monta el video (silenciado, en bucle) cuando el navegador queda libre", () => {
    const src = readFileSync("src/components/layout/Logo.tsx", "utf8");
    expect(src).toMatch(/whenIdle\(\)/);
    expect(src).toMatch(/<video[\s\S]*?autoPlay[\s\S]*?muted[\s\S]*?loop[\s\S]*?playsInline/);
    expect(src).toMatch(/LOGO_POSTER/);
    expect(src).not.toMatch(/logo-animado-128\.webp/);
    expect(src).not.toMatch(/\bpriority\b/);
  });
  it("REQ-11060: con movimiento reducido se queda el logo fijo", () => {
    expect(readFileSync("src/components/layout/Logo.tsx", "utf8")).toMatch(/prefers-reduced-motion/);
  });
  it("REQ-11060: la pantalla de error global también usa el video ligero (no el WebP de 183 KB), con el cuadro fijo como póster", () => {
    const src = readFileSync("src/app/global-error.tsx", "utf8");
    expect(src).not.toMatch(/logo-animado-128\.webp/);
    expect(src).toMatch(/LOGO_VIDEO/);
    expect(src).toMatch(/LOGO_POSTER/);
    expect(src).toMatch(/<video[\s\S]*?autoPlay[\s\S]*?muted[\s\S]*?loop[\s\S]*?playsInline/);
  });
});
