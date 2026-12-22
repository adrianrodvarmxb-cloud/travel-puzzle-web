import { describe, expect, it } from "vitest";
import { DESCRIPCIONES_PROPIAS, descripcionPropiaHtml } from "./descripciones-propias";

const IDIOMAS = ["es", "en", "pt", "fr", "de", "it"] as const;

describe("descripciones propias", () => {
  it("REQ-11744: cada texto trae los 6 idiomas, sin «gratis», precios, voseo ni plataformas", () => {
    for (const [clave, porIdioma] of Object.entries(DESCRIPCIONES_PROPIAS)) {
      for (const l of IDIOMAS) {
        const html = descripcionPropiaHtml(...(clave.split(":") as [string, string]), l);
        expect(html, `${clave} ${l}`).toBeTruthy();
        expect(porIdioma[l].destacan.length).toBeGreaterThanOrEqual(3);
        expect(html).not.toMatch(/gratis|gratuit|kostenlos|\bfree\b(?! time)|[$€£]|tangol|tripadvisor|losviajeros|civitatis/i);
        if (l === "es") expect(html).not.toMatch(/(?<!\p{L})(podés|tenés|vení|llevá|reservá|recorré|disfrutá|conocé|elegí|revisá)(?!\p{L})/iu);
      }
    }
  });
  it("REQ-11744: sin texto propio devuelve null (la ficha conserva la del proveedor)", () => {
    expect(descripcionPropiaHtml("tangol", "999999", "es")).toBeNull();
  });
});
