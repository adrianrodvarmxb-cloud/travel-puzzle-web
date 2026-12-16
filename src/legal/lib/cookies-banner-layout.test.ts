import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { BANNER_CLASSES } from "./cookies-banner-layout";

describe("REQ-11017: banner de cookies compacto que no tapa el buscador ni el H1", () => {
  it("REQ-11017: en escritorio va abajo a la derecha y mide como máximo 360 px", () => {
    expect(BANNER_CLASSES).toMatch(/\bsm:right-4\b/);
    expect(BANNER_CLASSES).toMatch(/\bsm:max-w-\[360px\]/);
    expect(BANNER_CLASSES).not.toMatch(/left-1\/2|-translate-x-1\/2/);
  });
  it("REQ-11017: en celular es una franja pegada al borde inferior, de lado a lado", () => {
    expect(BANNER_CLASSES).toMatch(/\binset-x-0\b/);
    expect(BANNER_CLASSES).toMatch(/\bbottom-0\b/);
  });
  it("REQ-11017: se pinta cuando el navegador queda libre (no compite por el LCP) y conserva el texto completo del dictamen", () => {
    const src = readFileSync("src/components/legal/CookiesBanner.tsx", "utf8") + readFileSync("src/components/legal/CookiesAviso.tsx", "utf8"); // REQ-11395: vista aparte
    expect(src).toMatch(/whenIdle\(\)/);
    expect(src).toMatch(/\{t\.texto\}/);
    expect(src).toMatch(/BANNER_CLASSES/);
  });
});

describe("REQ-11164: en celular el aviso es una barra compacta abajo (decisión del PO, 10-12-2026)", () => {
  it("REQ-11164: el texto ocupa a lo más 2 líneas en celular y completo en escritorio", async () => {
    const { TEXT_CLASSES, TEXT_OPEN_CLASSES } = await import("./cookies-banner-layout");
    expect(TEXT_CLASSES).toMatch(/\bline-clamp-2\b/);
    expect(TEXT_CLASSES).toMatch(/\bsm:line-clamp-none\b/);
    expect(TEXT_OPEN_CLASSES).not.toMatch(/line-clamp-2/);
  });
  it("REQ-11164: el texto completo del dictamen sigue en la página y se abre con «Leer más» en celular", () => {
    const src = readFileSync("src/components/legal/CookiesBanner.tsx", "utf8") + readFileSync("src/components/legal/CookiesAviso.tsx", "utf8"); // REQ-11395: vista aparte
    expect(src).toMatch(/\{t\.texto\}/);
    expect(src).toMatch(/aria-expanded/);
    expect(src).toMatch(/Leer más/);
    expect(src).toMatch(/sm:hidden/);
  });
});
