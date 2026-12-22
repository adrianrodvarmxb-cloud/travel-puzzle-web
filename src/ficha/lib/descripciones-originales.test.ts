import { describe, expect, it } from "vitest";
import { frasesCopiadas } from "@/seo/lib/descripcion-propia";
import { DESCRIPCIONES_PROPIAS, descripcionPropiaHtml } from "./descripciones-propias";
import originales from "./descripciones-originales.fixture.json";

// El texto del proveedor tal como está en producción (D1), para comparar. Clave «proveedor:id».
const ORIGINALES: Record<string, Partial<Record<"es" | "en", string>>> = originales;

describe("descripciones propias frente al original", () => {
  it("REQ-11744: cada descripción tiene su original y no repite 6 palabras seguidas del proveedor", () => {
    for (const clave of Object.keys(DESCRIPCIONES_PROPIAS)) {
      expect(ORIGINALES[clave]?.es, clave).toBeTruthy();
      for (const [l, original] of Object.entries(ORIGINALES[clave])) {
        const html = descripcionPropiaHtml(...(clave.split(":") as [string, string]), l as "es" | "en")!;
        expect(frasesCopiadas(html, original!), `${clave} ${l}`).toEqual([]);
      }
    }
  });
  it("REQ-11744: la comparación detecta una frase copiada aunque cambien acentos o etiquetas", () => {
    expect(frasesCopiadas("<p>Guías locales profundamente arraigados en la comunidad hoy</p>", "guias locales <b>profundamente</b> arraigados en la comunidad")).not.toEqual([]);
    expect(frasesCopiadas("Caminas con vecinos del barrio", "Nuestros guías locales están arraigados en la comunidad")).toEqual([]);
  });
});
