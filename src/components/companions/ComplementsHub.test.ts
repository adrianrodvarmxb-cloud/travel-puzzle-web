import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ComplementsHub } from "./ComplementsHub";
import { DEFAULT_REGISTRY, hubModel } from "@/companions/lib/registry";
import { trasladosCopy } from "@/transfers/lib/hub-copy";

const groups = hubModel(DEFAULT_REGISTRY, { whatsapp: "525536490320", citiesByEntry: { bigbus: ["Londres"] } });
const html = renderToStaticMarkup(createElement(ComplementsHub, { groups, transferWidgetSrc: "https://tpwgts.com/content?x=1", labels: trasladosCopy("es").labels }));

describe("Sección independiente de complementos", () => {
  it("REQ-121: lista Transporte con traslados y bus turístico, cada uno con quién cobra", () => {
    expect(html).toContain(">Transporte<");
    expect(html).toContain("Traslado del aeropuerto a tu hotel");
    expect(html).toContain("Bus turístico hop-on hop-off");
    expect(html).toContain("Lo reservas con Kiwitaxi");
    expect(html).toContain("Lo reservas con Travel Puzzle");
    expect(html).not.toContain("A cotizar"); // REQ-11595
    expect(html).toContain('<a href="/traslados#transporte-turistico" class='); // REQ-11595: misma pestaña
    expect(html).toContain("Disponible en 1 ciudad<"); expect(html).toContain("Londres"); // REQ-11572: ciudades plegables
  });

  it("REQ-120: el cuadro de Kiwitaxi no se pinta suelto: solo al tocar «Buscar traslado»", () => {
    expect(html).toContain("Buscar traslado");
    expect(html).not.toContain("tpwgts.com");
    expect(html).not.toContain("Buscador de traslados");
  });
});

describe("REQ-11572: Transporte más visual", () => {
  it("REQ-11572: cada tarjeta lleva foto con srcset, sellos y quién la vende; sin el párrafo largo", () => {
    expect(html).toContain('srcSet="/traslados/aeropuerto-640.webp 640w, /traslados/aeropuerto-1200.webp 1200w"');
    expect(html).toContain("Te espera con tu nombre");
    expect(html).toContain("Sube y baja cuando quieras");
    expect(html).not.toContain("Traslado privado con chofer que te espera con tu nombre a la llegada");
    expect(html).toContain("<details");
  });
});
