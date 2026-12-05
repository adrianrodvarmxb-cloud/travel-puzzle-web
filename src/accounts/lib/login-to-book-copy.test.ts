import { describe, it, expect } from "vitest";
import { LOGIN_TO_BOOK, loginToBookCopy } from "./login-to-book-copy";
import { PROHIBIDAS_SITIO, textsOf } from "@/site/lib/vocab";

describe("REQ-11075: texto de «Entra para reservar» en cada idioma del sitio", () => {
  it("REQ-11075: existe en es, en, pt, fr, de e it con las mismas llaves", () => {
    const keys = Object.keys(LOGIN_TO_BOOK.es).sort();
    for (const l of ["es", "en", "pt", "fr", "de", "it"] as const) expect(Object.keys(LOGIN_TO_BOOK[l]).sort()).toEqual(keys);
  });
  it("REQ-11075: un idioma desconocido cae en español", () => {
    expect(loginToBookCopy("xx")).toBe(LOGIN_TO_BOOK.es);
  });
  it("REQ-11075: sin vocabulario prohibido ni nombres de proveedores", () => {
    for (const t of textsOf(LOGIN_TO_BOOK)) expect(t).not.toMatch(PROHIBIDAS_SITIO);
  });
});
