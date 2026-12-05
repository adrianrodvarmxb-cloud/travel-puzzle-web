import { describe, expect, it } from "vitest";
import { edgeTrace } from "./smoke";

// REQ-10956 (INC-030): el contrato de idioma del humo deja el rastro del borde de cada página (`x-tp-cache` y `cf-ray`)
// para saber, cuando `/en` da 503, si la respuesta salió de la copia del Worker o de una renovación y desde qué PoP.
describe("REQ-10956: rastro del borde en el contrato de idioma", () => {
  it("REQ-10956: imprime x-tp-cache y cf-ray tal como llegan", () => {
    expect(edgeTrace({ "x-tp-cache": "STALE", "cf-ray": "9a1b2c3d4e5f6789-MIA" })).toBe("x-tp-cache=STALE cf-ray=9a1b2c3d4e5f6789-MIA");
  });
  it("REQ-10956: sin cabecera lo dice en vez de callarlo (una 503 sin x-tp-cache no pasó por la caché del Worker)", () => {
    expect(edgeTrace({ "cf-ray": "abc-GRU" })).toBe("x-tp-cache=(sin cabecera) cf-ray=abc-GRU");
    expect(edgeTrace({})).toBe("x-tp-cache=(sin cabecera) cf-ray=(sin cabecera)");
  });
  it("REQ-10956: no distingue mayúsculas en el nombre de la cabecera y recorta espacios del valor", () => {
    expect(edgeTrace({ "X-TP-Cache": " HIT ", "CF-Ray": "123-QRO" })).toBe("x-tp-cache=HIT cf-ray=123-QRO");
  });
});
