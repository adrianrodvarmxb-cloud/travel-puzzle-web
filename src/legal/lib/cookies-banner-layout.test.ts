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
    expect(src).toMatch(/clasesAvisoCookies\(ruta\)/); // REQ-11469: las clases salen de clasesAvisoCookies, que parte de BANNER_CLASSES (lo revisa su test)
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

describe("REQ-11469: opción B de REQ-11017 (decisión del PO, 16-12-2026): en el inicio, en escritorio, el aviso sube por encima de la tarjeta «En pantalla»", () => {
  it("REQ-11469: en / y /en el aviso se ancla arriba en escritorio (lg) y termina antes de la tarjeta «En pantalla» (y = 563 px)", async () => {
    const { clasesAvisoCookies, AVISO_INICIO_TOP_PX } = await import("./cookies-banner-layout");
    for (const ruta of ["/", "/en", "/en/"]) {
      const c = clasesAvisoCookies(ruta);
      expect(c).toMatch(/\blg:top-\[\d+px\]/);
      expect(c).toMatch(/\blg:bottom-auto\b/);
    }
    // El aviso más alto (con «Aceptar» y «Solo necesarias») mide 180 px a 1366: debe terminar arriba de la tarjeta.
    expect(AVISO_INICIO_TOP_PX + 180).toBeLessThan(563);
  });
  it("REQ-11469: en las demás páginas y en celular el aviso no cambia (franja abajo; 360 px abajo a la derecha)", async () => {
    const { clasesAvisoCookies } = await import("./cookies-banner-layout");
    for (const ruta of ["/tours", "/en/tours", "/cookies", null]) expect(clasesAvisoCookies(ruta)).toBe(BANNER_CLASSES);
    expect(clasesAvisoCookies("/")).toContain(BANNER_CLASSES);
    expect(clasesAvisoCookies("/")).not.toMatch(/(^|\s)(sm:|md:)?top-/);
  });
  it("REQ-11469: las dos vistas del aviso usan la posición por ruta", () => {
    const src = readFileSync("src/components/legal/CookiesAviso.tsx", "utf8");
    expect(src).toMatch(/usePathname\(\)/);
    expect(src.match(/className=\{clasesAvisoCookies\(ruta\)\}/g)?.length).toBe(2);
  });
});
