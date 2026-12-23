import { describe, expect, it } from "vitest";
import { localeRouting } from "./path";
import { htmlLang } from "./locales";

describe("Guías en idiomas sin versión y lang del documento", () => {
  it("REQ-11929: /pt|fr|de|it/guias va a la guía en inglés, no a un 404", () => {
    for (const l of ["pt", "fr", "de", "it"]) expect(localeRouting(`/${l}/guias`, new URLSearchParams(), true)).toEqual({ type: "redirect", status: 302, location: "/en/guias" });
    expect(localeRouting("/en/guias", new URLSearchParams(), true)).toEqual({ type: "rewrite", lang: "en", path: "/guias" });
    expect(localeRouting("/guias", new URLSearchParams(), true)).toMatchObject({ type: "rewrite", lang: "es" });
  });
  it("REQ-11933: <html lang> es el idioma con el que pinta el servidor", () => {
    expect(htmlLang({ lang: "fr", locked: false })).toBe("fr");
    expect(htmlLang({ lang: "de", locked: true })).toBe("de");
    expect(htmlLang(null)).toBe("es");
  });
});
