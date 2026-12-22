import { describe, expect, it } from "vitest";
import { carritoMilaOn, codigoLectura, enlaceMila, etiquetaOculta, leerCodigoLectura, leerEtiquetaOculta, MENSAJE_MILA, prefijoCoincide } from "./mila";
import { cartAddOn } from "./flags";

const ID = "0f8fad5b-d9cb-469f-a165-70867728950e";
const HASH = "ab".repeat(32);

describe("Código de lectura del carrito para Mila (REQ-11429)", () => {
  it("REQ-11429: id + inicio de la huella, ida y vuelta; formas malas = null", () => {
    const c = codigoLectura(ID, HASH)!;
    expect(c).toBe("0f8fad5bd9cb469fa16570867728950e" + "ab".repeat(8));
    expect(leerCodigoLectura(c)).toEqual({ id: ID, prefijo: "ab".repeat(8) });
    expect(codigoLectura("no-uuid", HASH)).toBeNull();
    expect(codigoLectura(ID, "corta")).toBeNull();
    expect(leerCodigoLectura("xyz")).toBeNull();
    expect(leerCodigoLectura(null)).toBeNull();
    expect(leerCodigoLectura(c + "0")).toBeNull();
  });

  it("REQ-11429: el código no trae la huella completa (con él no se puede escribir)", () => {
    expect(codigoLectura(ID, HASH)!.includes(HASH)).toBe(false);
  });

  it("REQ-11429: viaja oculto en caracteres de ancho cero y se recupera igual", () => {
    const c = codigoLectura(ID, HASH)!;
    const tag = etiquetaOculta(c);
    expect(tag).toMatch(/^⁠⁠[​‌]+⁠$/);
    expect(leerEtiquetaOculta(`${MENSAJE_MILA}${tag}`)).toBe(c);
    expect(leerEtiquetaOculta(MENSAJE_MILA)).toBeNull();
  });

  it("REQ-11429: enlace de WhatsApp con el mensaje sin códigos visibles; sin número o sin código = null", () => {
    const c = codigoLectura(ID, HASH)!;
    const url = enlaceMila("+52 618 000 0000", c)!;
    expect(url.startsWith("https://wa.me/526180000000?text=")).toBe(true);
    const texto = decodeURIComponent(url.split("text=")[1]);
    expect(texto.replace(/[⁠​‌]/g, "")).toBe(MENSAJE_MILA);
    expect(enlaceMila("", c)).toBeNull();
    expect(enlaceMila("521", null)).toBeNull();
  });

  it("REQ-11429: el prefijo se compara completo", () => {
    expect(prefijoCoincide(HASH, "ab".repeat(8))).toBe(true);
    expect(prefijoCoincide(HASH, "ab".repeat(7) + "ac")).toBe(false);
    expect(prefijoCoincide(HASH, "ab")).toBe(false);
  });

  it("REQ-11429: bandera con valores nuevos de CART_ADD_ENABLED, sin variable nueva", () => {
    expect(carritoMilaOn({ CART_ADD_ENABLED: "mila" }, false)).toBe(true);
    expect(carritoMilaOn({ CART_ADD_ENABLED: "mila-preview" }, true)).toBe(true);
    expect(carritoMilaOn({ CART_ADD_ENABLED: "mila-preview" }, false)).toBe(false);
    expect(carritoMilaOn({ CART_ADD_ENABLED: "true" }, true)).toBe(false);
    expect(carritoMilaOn({}, true)).toBe(false);
    // El carrito sigue en producción con los valores nuevos.
    expect(cartAddOn({ CART_ADD_ENABLED: "mila" }, "www.travelpuzzle.com.mx")).toBe(true);
    expect(cartAddOn({ CART_ADD_ENABLED: "mila-preview" }, "www.travelpuzzle.com.mx")).toBe(true);
  });
});

describe("REQ-11763: el mensaje a Mila sale en el idioma de la página", () => {
  it("REQ-11763: seis idiomas distintos, con el código oculto intacto; otro idioma cae en español", () => {
    const c = "a".repeat(48);
    const textos = ["es", "en", "pt", "fr", "it", "de"].map((l) => new URL(enlaceMila("521", c, l)!).searchParams.get("text")!);
    expect(new Set(textos.map((t) => t.replace(/[⁠​‌]/g, ""))).size).toBe(6);
    for (const t of textos) expect(leerEtiquetaOculta(t)).toBe(c);
    expect(new URL(enlaceMila("521", c, "en")!).searchParams.get("text")).toContain("Hi, I'd like to review my trip with Mila.");
    expect(enlaceMila("521", c, "ja")).toBe(enlaceMila("521", c));
  });
});
