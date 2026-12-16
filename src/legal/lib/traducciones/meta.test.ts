import { describe, expect, it } from "vitest";
import { metaLegal } from "./meta";

const S = "https://travelpuzzle.com.mx";

describe("REQ-10802 · canonical y hreflang de los textos legales", () => {
  it("REQ-10802: español conserva su canonical y anuncia la versión en inglés si está al día", () => {
    const m = metaLegal({ siteUrl: S, path: "/terminos", lang: "es", traducida: false, enAlDia: true });
    expect(m.canonical).toBe("/terminos");
    expect(m.index).toBe(true);
    expect(m.languages).toEqual({ es: `${S}/terminos`, en: `${S}/en/terminos`, "x-default": `${S}/terminos` });
    expect(metaLegal({ siteUrl: S, path: "/terminos", lang: "es", traducida: false, enAlDia: false }).languages).toBeUndefined();
  });

  it("REQ-10802: inglés traducido: canonical propio, indexable y recíproco", () => {
    const m = metaLegal({ siteUrl: S, path: "/privacidad", lang: "en", traducida: true, enAlDia: true });
    expect(m).toEqual({ canonical: `${S}/en/privacidad`, index: true, languages: { es: `${S}/privacidad`, en: `${S}/en/privacidad`, "x-default": `${S}/privacidad` } });
  });

  it("REQ-10802 / REQ-662: pt, fr, de, it traducidos: canonical propio y noindex como el resto del sitio en esos idiomas", () => {
    for (const lang of ["pt", "fr", "de", "it"] as const) {
      const m = metaLegal({ siteUrl: S, path: "/terminos", lang, traducida: true, enAlDia: true });
      expect(m.canonical).toBe(`${S}/${lang}/terminos`);
      expect(m.index).toBe(false);
    }
  });

  it("REQ-10802: traducción vieja (se ve el español): canonical al español y noindex", () => {
    expect(metaLegal({ siteUrl: S, path: "/cookies", lang: "en", traducida: false, enAlDia: false })).toEqual({ canonical: "/cookies", index: false });
  });
});
