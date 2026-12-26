import { describe, expect, it } from "vitest";
import { erroresDeEscritura } from "@/seo/lib/revision-publicacion";
import { DESCRIPCIONES_PROPIAS, descripcionPropiaHtml } from "./descripciones-propias";

const IDIOMAS = ["es", "en", "pt", "fr", "de", "it"] as const;

describe("descripciones propias", () => {
  it("REQ-11744: cada texto trae los 6 idiomas, sin «gratis», precios, voseo ni plataformas", () => {
    for (const [clave, porIdioma] of Object.entries(DESCRIPCIONES_PROPIAS)) {
      for (const l of IDIOMAS) {
        const html = descripcionPropiaHtml(...(clave.split(":") as [string, string]), l);
        expect(html, `${clave} ${l}`).toBeTruthy();
        const n = porIdioma[l].destacan.length; // 0 = sin reseñas reales: la sección se omite
        expect(n === 0 || n >= 3, `${clave} ${l}`).toBe(true);
        expect(html).not.toContain("<ul></ul>");
        expect(html).not.toMatch(/gratis|gratuit|kostenlos|\bfree\b(?! time)|[$€£]|tangol|tripadvisor|losviajeros|civitatis/i);
        if (l === "es") expect(html).not.toMatch(/(?<!\p{L})(podés|tenés|vení|llevá|reservá|recorré|disfrutá|conocé|elegí|revisá)(?!\p{L})/iu);
      }
    }
  });
  it("REQ-11744: sin texto propio devuelve null (la ficha conserva la del proveedor)", () => {
    expect(descripcionPropiaHtml("tangol", "999999", "es")).toBeNull();
  });
});

describe("descripciones propias por proveedor", () => {
  it("REQ-11744: hay texto para FREETOUR y para los viajes de agencia", () => {
    expect(descripcionPropiaHtml("freetour", "4032", "es")).toContain("Sachsenhausen");
    expect(descripcionPropiaHtml("propios", "FCH-CN-C10-001", "es")).toContain("Beijing");
    expect(descripcionPropiaHtml("tangol", "168", "es")).toContain("Purmamarca");
  });
});

describe("guía de redacción en las descripciones", () => {
  it("REQ-12399: ningún texto propio, en ningún idioma, falla la revisión de publicación", () => {
    const mal = Object.keys(DESCRIPCIONES_PROPIAS).flatMap((clave) => IDIOMAS.flatMap((l) => {
      const texto = descripcionPropiaHtml(...(clave.split(":") as [string, string]), l)!.replace(/<[^>]+>/g, " ");
      return erroresDeEscritura(texto, l).map((e) => `${clave} ${l}: ${e}`);
    }));
    expect(mal).toEqual([]);
  });
  it("REQ-11757: cierra con un solo llamado a la acción y sin palabras que la línea de comunicación prohíbe", () => {
    for (const clave of Object.keys(DESCRIPCIONES_PROPIAS)) {
      const html = descripcionPropiaHtml(...(clave.split(":") as [string, string]), "es")!;
      expect(html.match(/Revisa fechas y opciones en esta página/g), clave).toHaveLength(1);
      expect(html).not.toMatch(/increíble|el mejor precio|garantizado\b(?<!no está garantizado)|única oportunidad|última|solo hoy|quedan \d+|verificad/i);
    }
  });
});
