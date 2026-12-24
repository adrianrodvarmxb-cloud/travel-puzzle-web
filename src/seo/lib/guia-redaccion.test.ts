import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { revisarTexto } from "./guia-redaccion";

describe("guía de redacción", () => {
  it("REQ-11757: marca urgencia inventada, «gratis», descuentos y adjetivos inflados", () => {
    expect(revisarTexto("¡Última oportunidad! Tour gratis con 20% de descuento, el mejor tour garantizado."))
      .toEqual(["urgencia", "gratis", "descuento", "inflado"]);
  });
  it("REQ-11757: deja pasar un texto que cumple, con «free tour» y «no está garantizado»", () => {
    expect(revisarTexto("Camina con guía por San Telmo en un free tour con cancelación gratis. Ver fauna no está garantizado; el último día es libre.")).toEqual([]);
  });
  it("REQ-11757: «AmazingLanka» es el nombre de una fuente, no un adjetivo; «amazing» suelto sí", () => {
    expect(revisarTexto("recomienda [AmazingLanka](https://amazinglanka.com/wp/museo).")).toEqual([]);
    expect(revisarTexto("An amazing tour.")).toEqual(["inflado"]);
  });
});

describe("textos propios que leen Google y las IA", () => {
  const leer = (f: string) => readFileSync(f, "utf8").split("\n").filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join("\n");
  it.each(["src/about/lib/content.ts", "src/about/lib/marca.ts", "src/blog/lib/i18n.ts", "src/seo/lib/meta.ts", "src/destinations/lib/hub-copy.ts",
    "src/destinations/lib/preguntas-pais.ts", "src/destinations/lib/regiones.ts", "src/destinations/lib/titulo-pais.ts", "src/destinations/lib/pieza-libre-copy.ts"])(
    "REQ-11757: %s cumple todas las reglas", (f) => { expect(revisarTexto(leer(f))).toEqual([]); });
  // En guías y blog, «descuento» es un dato de la taquilla oficial con su fuente (INAH, Parques Nacionales), no una promoción nuestra.
  it.each(["src/blog/content/diario.json", "src/destinations/content/guias.json"])("REQ-11757: %s, sin urgencia, «gratis» ni adjetivos inflados", (f) => {
    const texto = leer(f).replace(/the best[- ](known|preserved)|without hurrying/gi, "");
    expect(revisarTexto(texto).filter((r) => r !== "descuento")).toEqual([]);
  });
});
