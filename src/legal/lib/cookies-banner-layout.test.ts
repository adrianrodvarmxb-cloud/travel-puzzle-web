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

// REQ-11773 reemplaza a REQ-11469: la portada va centrada (como el video), así que en el inicio el aviso es una barra abajo.
describe("REQ-11773: en el inicio el aviso de cookies es una barra abajo, de lado a lado, sin tapar la portada", () => {
  it("REQ-11773: en / y /en, barra abajo a todo lo ancho también en escritorio", async () => {
    const { clasesAvisoCookies } = await import("./cookies-banner-layout");
    for (const ruta of ["/", "/en", "/en/"]) {
      const c = clasesAvisoCookies(ruta);
      expect(c).toMatch(/\bbottom-0\b/);
      expect(c).toMatch(/\binset-x-0\b/);
      expect(c).not.toMatch(/(^|\s)(sm:|md:|lg:)?(top-|max-w-|right-4)/);
    }
  });
  it("REQ-11773: en las demás páginas el aviso no cambia", async () => {
    const { clasesAvisoCookies } = await import("./cookies-banner-layout");
    for (const ruta of ["/tours", "/en/tours", "/cookies", null]) expect(clasesAvisoCookies(ruta)).toBe(BANNER_CLASSES);
  });
  it("REQ-11773: las dos vistas del aviso usan la posición por ruta", () => {
    const src = readFileSync("src/components/legal/CookiesAviso.tsx", "utf8");
    expect(src).toMatch(/usePathname\(\)/);
    expect(src.match(/className=\{clasesAvisoCookies\(ruta\)\}/g)?.length).toBe(2);
  });
});
