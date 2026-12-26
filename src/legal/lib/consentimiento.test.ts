import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  ANALITICA_CON_CONSENTIMIENTO, CLAVE_CONSENTIMIENTO, avisoConsentimientoVisible, leerConsentimiento, valorConsentimiento,
} from "./consentimiento";
import {
  BANNER_COOKIES, BANNER_COOKIES_CONSENTIMIENTO, CLAVE_ENTENDIDO, POLITICA_COOKIES, POLITICA_COOKIES_ANALITICA,
  SECCION_ANALITICA_CON_CONSENTIMIENTO, SECCION_ANALITICA_DICTAMEN, VERSIONES_POLITICA_COOKIES, politicaCookiesVigente,
  textoBannerConsentimiento,
} from "./cookies";

const src = (p: string) => readFileSync(p, "utf8");

describe("REQ-11313: consentimiento de cookies analíticas", () => {
  it("REQ-11313: guarda la elección con fecha y solo reconoce «aceptadas» o «necesarias»", () => {
    expect(valorConsentimiento("aceptadas", "2026-12-12T10:00:00.000Z")).toBe("aceptadas:2026-12-12");
    expect(leerConsentimiento("aceptadas:2026-12-12")).toBe("aceptadas");
    expect(leerConsentimiento("necesarias:2026-12-12")).toBe("necesarias");
    for (const raro of [null, undefined, "", "2026-12-12", "si", "aceptadas2026"]) expect(leerConsentimiento(raro)).toBeNull();
  });

  it("REQ-11313: el aviso sale con la bandera encendida mientras no haya elegido; nunca con la bandera apagada", () => {
    expect(avisoConsentimientoVisible({ encendido: true, consentimiento: null })).toBe(true);
    expect(avisoConsentimientoVisible({ encendido: true, consentimiento: "aceptadas" })).toBe(false);
    expect(avisoConsentimientoVisible({ encendido: true, consentimiento: "necesarias" })).toBe(false);
    expect(avisoConsentimientoVisible({ encendido: false, consentimiento: null })).toBe(false);
  });

  it("REQ-11313: la clave es nueva: quien solo pulsó «Entendido» vuelve a elegir", () => {
    expect(CLAVE_CONSENTIMIENTO).not.toBe(CLAVE_ENTENDIDO);
    expect(ANALITICA_CON_CONSENTIMIENTO).toBe(true);
  });
});

describe("REQ-11313: política y aviso solo suman (el §A y el §B siguen en el historial)", () => {
  it("REQ-11313: la nueva versión es el §A con solo el párrafo de analítica cambiado", () => {
    expect(POLITICA_COOKIES).toContain(SECCION_ANALITICA_DICTAMEN);
    expect(POLITICA_COOKIES_ANALITICA).not.toBe(POLITICA_COOKIES);
    expect(POLITICA_COOKIES_ANALITICA.replace(SECCION_ANALITICA_CON_CONSENTIMIENTO, SECCION_ANALITICA_DICTAMEN)).toBe(POLITICA_COOKIES);
    for (const t of ["Google Analytics 4", "_ga", "«Aceptar»", "«Solo necesarias»", "Cambiar mis preferencias de cookies", "Travelpayouts / Kiwitaxi", "tp_cart"]) {
      expect(POLITICA_COOKIES_ANALITICA).toContain(t);
    }
    expect(POLITICA_COOKIES_ANALITICA).not.toMatch(/gratis/i);
  });

  it("REQ-11313: rige desde el 12-12-2026; antes sigue el §A; ninguna versión se borró", () => {
    expect(politicaCookiesVigente("2026-12-12")?.texto).toBe(POLITICA_COOKIES_ANALITICA);
    expect(politicaCookiesVigente("2026-12-11")?.texto).toBe(POLITICA_COOKIES);
    expect(VERSIONES_POLITICA_COOKIES.length).toBe(3);
    expect(VERSIONES_POLITICA_COOKIES[2].fuente).toMatch(/REQ-11313/);
  });

  it("REQ-11313: el aviso dice lo mismo que §B más la analítica opcional, en es y en; otro idioma cae al español", () => {
    expect(BANNER_COOKIES.es.texto).toContain("No usamos cookies analíticas"); // §B intacto en el historial
    const es = BANNER_COOKIES_CONSENTIMIENTO.es;
    expect(es).toMatchObject({ aceptar: "Aceptar", soloNecesarias: "Solo necesarias", verPolitica: "Ver política" });
    expect(es.texto).toContain("cookies estrictamente necesarias");
    expect(es.texto).toContain("Google Analytics");
    expect(es.texto).toContain("no las usamos para publicidad");
    expect(es.texto).toContain("socios externos aplican sus propias políticas");
    expect(BANNER_COOKIES_CONSENTIMIENTO.en.aceptar).toBe("Accept");
    expect(textoBannerConsentimiento("xx")).toBe(es);
    expect(textoBannerConsentimiento("en")).toBe(BANNER_COOKIES_CONSENTIMIENTO.en);
  });

  it("REQ-11313: el aviso tiene «Aceptar» y «Solo necesarias», avisa a la analítica y /cookies deja cambiar la elección", () => {
    // REQ-11395: la vista del aviso vive en CookiesAviso.tsx (se baja aparte); el aviso completo son los dos archivos.
    const banner = src("src/components/legal/CookiesBanner.tsx") + src("src/components/legal/CookiesAviso.tsx");
    expect(banner).toContain("elegir('necesarias')");
    expect(banner).toContain("elegir('aceptadas')");
    expect(banner).toContain("EVENTO_CONSENTIMIENTO");
    expect(banner).toContain('data-aviso="cookies"');
    expect(src("src/app/cookies/page.tsx")).toContain("<PreferenciasCookies />");
    const layout = src("src/app/layout.tsx");
    expect(layout).toContain('<SectionBoundary name="analitica"><Analitica');
  });
});
