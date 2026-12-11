import { describe, expect, it } from "vitest";
import { BRIEF_LEAD_MAX, briefParts, briefText } from "./brief-view";

describe("«En breve» de la ficha única", () => {
  it("REQ-10816: sale el texto del modelo; vacío no sale", () => {
    expect(briefText({ brief: " Un día en el glaciar. ", provider: "ejemplo", operator: "Operador X" })).toBe("Un día en el glaciar.");
    expect(briefText({ brief: "  ", provider: "ejemplo", operator: null })).toBeNull();
  });

  // REQ-11197 reemplaza el «oculto en FREETOUR» de REQ-570: lo decide el interruptor de enriquecimiento del proveedor.
  it("REQ-11197: FREETOUR lleva «En breve» (con su permiso) y la frase que nombra a FREETOUR se cae", () => {
    expect(briefText({ brief: "Un día en el glaciar.", provider: "freetour", operator: null })).toBe("Un día en el glaciar.");
    expect(briefText({ brief: "Recorre el centro a pie. Reserva gratis en FREETOUR.com.", provider: "freetour", operator: null })).toBe("Recorre el centro a pie.");
    expect(briefText({ brief: "Reserva en freetour.com.", provider: "freetour", operator: null })).toBeNull();
  });

  it("REQ-10816: nunca nombra al operador: si el texto lo menciona, el bloque se oculta", () => {
    expect(briefText({ brief: "Con Operador X conoces el glaciar.", provider: "ejemplo", operator: "operador x" })).toBeNull();
  });
});

/** «En breve» real de Ushuaia (Tangol), ya en texto: unas 15 líneas en celular. */
const USHUAIA = "La mejor excursión hacia la Isla de Lobos y Pájaros consiste en una navegación de medio día por el Canal de Beagle desde la cual podremos obtener increíbles vistas panorámicas de la ciudad y sus alrededores. Desde el catamarán, observaremos varios puntos de interés, como el famoso Faro Les Eclaireurs, y entraremos en contacto con la fauna autóctona, navegando alrededor de la Isla de Lobos y la Isla de Pajaros. Además, desembarcaremos en la Isla Bridges, donde recorreremos un corto sendero mientras aprendemos parte de la historia de los Yámanas y alcanzaremos un punto panorámico con increíbles vistas del Canal de Beagle, la Ciudad de Ushuaia y la Cordillera de los Andes. La Navegación Canal Beagle E Isla De Los Lobos es una actividad esencial en su visita a Ushuaia ¡No te la podes perder!";

describe("REQ-11070 (pedido de ficha C2): «En breve» de verdad breve, con «Ver más»", () => {
  it("REQ-11070: un texto largo deja a la vista la primera oración y el resto detrás de «Ver más», sin perder ni cambiar una palabra", () => {
    const p = briefParts(USHUAIA, "es")!;
    expect(p.lead).toBe(USHUAIA.slice(0, USHUAIA.indexOf(". ") + 1));
    expect(p.rest).toBe(USHUAIA.slice(USHUAIA.indexOf(". ") + 2));
    expect(`${p.lead} ${p.rest}`).toBe(USHUAIA);
    expect(p.lead.length).toBeLessThanOrEqual(BRIEF_LEAD_MAX);
    expect(p.moreLabel).toBe("Ver más");
    expect(briefParts(USHUAIA, "en")!.moreLabel).toBe("Read more");
  });

  it("REQ-11070: un texto corto sale completo, sin «Ver más»; sin texto, nada", () => {
    expect(briefParts("Un día en el glaciar.", "es")).toEqual({ lead: "Un día en el glaciar.", rest: null, moreLabel: "Ver más" });
    expect(briefParts(null, "es")).toBeNull();
  });
});
