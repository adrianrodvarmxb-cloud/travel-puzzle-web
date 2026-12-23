import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { practicosMx } from "./practicos-mx";
import { PracticosMxNota } from "@/components/ficha/blocks/PracticosMxNota";

describe("REQ-11944: datos prácticos desde México en la ficha", () => {
  it("REQ-11944: moneda, hora frente a CDMX, enchufes y fuentes", () => {
    const n = practicosMx("FR", "Paris", "es")!;
    expect(n.datos.map((d) => d.valor)).toEqual(["euro (EUR)", "7 h más que en la CDMX en enero y 8 h más que en la CDMX en julio", "Tipo C, E. En México se usan A y B."]);
    const html = renderToStaticMarkup(createElement(PracticosMxNota, n));
    expect(html).toContain("Datos prácticos desde México");
    expect(html).toContain("cldr.unicode.org");
  });
  it("REQ-11944: país con varias horas y ciudad sin identificar no afirma la hora", () => {
    expect(practicosMx("US", "Ciudad X", "es")!.datos.map((d) => d.etiqueta)).toEqual(["Moneda", "Enchufes"]);
  });
  it("REQ-11944: México, país sin datos u otro idioma no muestran el bloque", () => {
    expect(practicosMx("MX", "Cancún", "es")).toBeNull();
    expect(practicosMx("ZZ", null, "es")).toBeNull();
    expect(practicosMx("FR", "Paris", "pt")).toBeNull();
  });
});
