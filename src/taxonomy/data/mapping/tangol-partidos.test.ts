import { describe, expect, it } from "vitest";
import { DEFAULT_DICTIONARY, DEFAULT_MAPPINGS } from "@/taxonomy/data";
import { catalogClassifier, isPublishable } from "@/taxonomy/lib/publish";
import { CATEGORIA_PARTIDOS, TANGOL_PARTIDOS_PROVIDER_ID } from "@/tangol/lib/partidos";

describe("mapeo de las entradas a partidos de Tangol", () => {
  it("REQ-11172: un partido es «Boletos y entradas» con tema Deportes y sale en /tours y /destinos (catálogo único)", () => {
    const classify = catalogClassifier(DEFAULT_DICTIONARY, DEFAULT_MAPPINGS);
    const c = classify({ providerId: TANGOL_PARTIDOS_PROVIDER_ID, categoryId: CATEGORIA_PARTIDOS, price: 180, durationMinutes: null, title: "Boca Juniors vs River Plate", cities: ["Buenos Aires"] } as never);
    expect(c.formato).toBe("entradas");
    expect(c.seccion).toBe("experiencias");
    expect(c.temas).toContain("deportivo");
    expect(isPublishable(c.formato, "/tours")).toBe(true);
    expect(isPublishable(c.formato, "/destinos")).toBe(true);
  });

  it("REQ-11172: el título no cambia el formato aunque diga «tour» o «traslado» (categoría fija)", () => {
    const classify = catalogClassifier(DEFAULT_DICTIONARY, DEFAULT_MAPPINGS);
    const c = classify({ providerId: TANGOL_PARTIDOS_PROVIDER_ID, categoryId: CATEGORIA_PARTIDOS, price: 180, durationMinutes: null, title: "Tour y traslado al partido", cities: [] } as never);
    expect(c.formato).toBe("entradas");
  });
});
