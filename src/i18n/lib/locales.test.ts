import { describe, expect, it } from "vitest";
import { cookieLanguage, htmlLang, needsServerRefresh, ogLocale } from "./locales";

describe("idioma del documento", () => {
  it("REQ-664: <html lang> y og:locale del idioma de la URL; sin bandera o fuera de alcance, el de la cookie (REQ-11933 reemplaza el «siempre español»)", () => {
    expect(htmlLang({ lang: "en", locked: true })).toBe("en");
    expect(htmlLang({ lang: "en", locked: false })).toBe("en");
    expect(htmlLang(null)).toBe("es");
    expect(["es", "en", "pt", "fr", "it", "de"].map((l) => ogLocale(l as "es"))).toEqual(["es_MX", "en_US", "pt_BR", "fr_FR", "it_IT", "de_DE"]);
  });
});

describe("REQ-659: página sin idioma en la URL que el cliente cambia al idioma del navegador", () => {
  it("REQ-659: si el servidor pintó en otro idioma, se vuelve a pedir al servidor (ya con la cookie) para no mezclar idiomas", () => {
    expect(needsServerRefresh({ serverLang: "es", appliedLang: "en", locked: false })).toBe(true);
    expect(needsServerRefresh({ serverLang: "en", appliedLang: "en", locked: false })).toBe(false);
    expect(needsServerRefresh({ serverLang: "es", appliedLang: "en", locked: true })).toBe(false);
  });
});

describe("REQ-659: idioma con el que pintó el servidor, leído de la cookie antes de reescribirla", () => {
  it("REQ-659: la cookie preferredLanguage válida manda; sin cookie o inválida, español (como getPreferredLanguage)", () => {
    expect(cookieLanguage("a=1; preferredLanguage=en; b=2")).toBe("en");
    expect(cookieLanguage("preferredLanguage=xx")).toBe("es");
    expect(cookieLanguage("")).toBe("es");
  });
});

describe("REQ-11537: idioma de la compra para todo mensaje al cliente", () => {
  it("REQ-11537: devuelve el mismo idioma en los 6 del sitio (también pt-BR, EN); vacío u otro, español", async () => {
    const { idiomaCompra } = await import("./locales");
    expect(["es", "en", "pt", "fr", "de", "it"].map(idiomaCompra)).toEqual(["es", "en", "pt", "fr", "de", "it"]);
    expect(idiomaCompra("pt-BR")).toBe("pt");
    expect(idiomaCompra(" EN ")).toBe("en");
    expect(idiomaCompra(null)).toBe("es");
    expect(idiomaCompra("zh")).toBe("es");
  });
});
