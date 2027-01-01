import { describe, expect, it } from "vitest";
import { taxonomyChips, TEMAS_MAX, FREETOUR_ATRIBUTOS_MAX } from "./taxonomy-view";
import { DEFAULT_DICTIONARY, DEFAULT_MAPPINGS } from "@/taxonomy/data/index";
import { classify } from "@/taxonomy/lib/classify";
import { DEFAULT_GATES } from "@/taxonomy/lib/gates";

const t = (slug: string) => ({ slug, label: slug.toUpperCase() });
const tax = { tipo: t("excursion"), temas: [t("naturaleza"), t("glaciares"), t("fotografia"), t("aventura")], atributos: [t("traslado"), t("guia"), t("almuerzo")] };

describe("taxonomía de la ficha única", () => {
  it("REQ-10814: tipo + hasta 3 temas + atributos, sin repetidos", () => {
    const chips = taxonomyChips(tax, "ejemplo");
    expect(TEMAS_MAX).toBe(3);
    expect(chips.map((c) => c.slug)).toEqual(["excursion", "naturaleza", "glaciares", "fotografia", "traslado", "guia", "almuerzo"]);
    expect(chips[0].kind).toBe("tipo");
    expect(taxonomyChips({ ...tax, atributos: [t("excursion"), t("guia")] }, "ejemplo").filter((c) => c.slug === "excursion")).toHaveLength(1);
  });

  it("REQ-10814: FREETOUR, solo tipo y dos atributos (decisión 10); sin datos, nada", () => {
    expect(FREETOUR_ATRIBUTOS_MAX).toBe(2);
    expect(taxonomyChips(tax, "freetour").map((c) => c.slug)).toEqual(["excursion", "traslado", "guia"]);
    expect(taxonomyChips({ tipo: null, temas: [], atributos: [] }, "ejemplo")).toEqual([]);
  });
});

// REQ-10940: la insignia es el chip «En español»; sin el dato no sale.
describe("REQ-10940: insignia de guía en español en la ficha", () => {
  const chipsDe = (idiomas: string[]) => {
    const { atributos } = classify({ proveedor: "propios", categoriaId: "tour", precio: 100, durationDays: 1, titulo: "Lima", idiomas }, DEFAULT_DICTIONARY, DEFAULT_MAPPINGS, DEFAULT_GATES);
    return taxonomyChips({ tipo: null, temas: [], atributos: atributos.map(t) }, "propios").map((c) => c.slug);
  };
  it("REQ-10940: con español en los idiomas del guía lleva la insignia; sin él, nada", () => {
    expect(chipsDe(["es", "en"])).toContain("idioma-es");
    expect(chipsDe(["en"])).not.toContain("idioma-es");
  });
});
