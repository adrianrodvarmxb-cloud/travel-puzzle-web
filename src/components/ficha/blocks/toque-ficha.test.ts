import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MigasBlock } from "./MigasBlock";
import { EnBreveBlock } from "./EnBreveBlock";
import { PreguntasBlock } from "./PreguntasBlock";

describe("REQ-10933: áreas de toque de 44 px en la ficha única", () => {
  it("REQ-10933: migas, «Ver más» y preguntas crecen con relleno y margen negativo (sin mover nada)", () => {
    const migas = renderToStaticMarkup(createElement(MigasBlock, { items: [{ name: "Inicio", href: "/" }, { name: "Tour", href: "/t" }] }));
    expect(migas).toMatch(/<a[^>]*class="[^"]*-mx-2 -my-3 px-2 py-3/);
    const breve = renderToStaticMarkup(createElement(EnBreveBlock, { text: "a", rest: "b", heading: "En breve" }));
    expect(breve).toMatch(/<summary class="[^"]*-my-3 py-3/);
    const faq = renderToStaticMarkup(createElement(PreguntasBlock, { view: { heading: "P", items: [{ id: "1", q: "q", a: "a" }], legend: "l", legendLang: "es" } as never }));
    expect(faq).toMatch(/<summary class="[^"]*-mx-4 -my-3 [^"]*px-4 py-3/);
  });
});
