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
});
