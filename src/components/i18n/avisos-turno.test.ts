// REQ-11069 (pedido de ficha C1 y C5): avisos de cookies e idioma uno a la vez y sin tapar la barra fija de reserva.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { NOTICE_ATTR, NOTICE_EVENT } from "@/i18n/lib/suggest";

const src = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("REQ-11069: avisos uno a la vez y por encima de la barra de reserva", () => {
  it("REQ-11069: el aviso de cookies marca que está abierto y avisa; el de idioma espera su turno con esa marca", () => {
    const cookies = src("src/components/legal/CookiesBanner.tsx");
    const idioma = src("src/components/i18n/LanguageSuggestion.tsx");
    expect(cookies).toContain("NOTICE_ATTR");
    expect(cookies).toContain("NOTICE_EVENT");
    expect(idioma).toContain("otherNotice");
    expect(idioma).toContain("addEventListener(NOTICE_EVENT");
    expect(NOTICE_ATTR).toBe("avisoCookies");
    expect(NOTICE_EVENT).toBe("tp:avisos");
  });

  it("REQ-11069: los dos avisos llevan `data-aviso` y, con la barra fija en la página (ambas barras con `data-barra-celular`), suben por encima de ella en celular", () => {
    expect(src("src/components/legal/CookiesAviso.tsx") /* REQ-11395: la vista del aviso vive aquí */).toContain('data-aviso="cookies"');
    // En celular el aviso de cookies es compacto (letra chica y menos relleno) para tapar lo menos posible la primera pantalla.
    // REQ-11017 reemplaza las clases exactas: franja compacta abajo en celular (ver src/legal/lib/cookies-banner-layout.test.ts).
    expect(src("src/legal/lib/cookies-banner-layout.ts")).toMatch(/px-3 py-2 text-\[11px\]/);
    expect(src("src/components/i18n/LanguageSuggestion.tsx")).toContain('data-aviso="idioma"');
    expect(src("src/components/tours/one/TourMobileBar.tsx")).toContain("data-barra-celular");
    expect(src("src/components/ficha/panel/MobileBar.tsx")).toContain("data-barra-celular");
    expect(src("src/app/globals.css")).toMatch(/body:has\(\[data-barra-celular\]\) \[data-aviso\]\s*\{\s*bottom: calc\(env\(safe-area-inset-bottom\) \+ 5\.5rem\);/);
  });
});
