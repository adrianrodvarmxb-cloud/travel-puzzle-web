import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TaxonomiaBlock } from "./TaxonomiaBlock";
import { DatosClaveBlock } from "./DatosClaveBlock";
import { EnBreveBlock } from "./EnBreveBlock";
import { taxonomyChips } from "@/ficha/lib/taxonomy-view";
import { keyFactsRows } from "@/ficha/lib/key-facts";
import { briefHeading, briefText } from "@/ficha/lib/brief-view";
import { fichaEjemplo } from "@/ficha/lib/fixtures";

const f = fichaEjemplo();
const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);

describe("Bloques 4, 5 y 6 de la ficha única", () => {
  it("REQ-10814: la taxonomía pinta el tipo primero; sin etiquetas no pinta nada", () => {
    const out = html(createElement(TaxonomiaBlock, { chips: taxonomyChips(f.taxonomy, f.provider) }));
    expect(out).toContain('data-kind="tipo"');
    expect(out).toContain("Excursión de un día");
    expect(html(createElement(TaxonomiaBlock, { chips: [] }))).toBe("");
  });

  it("REQ-10815: datos clave solo con filas con dato, nunca «N/D»", () => {
    const out = html(createElement(DatosClaveBlock, { rows: keyFactsRows(f.facts, f.lang) }));
    expect(out.match(/<dt/g)).toHaveLength(5);
    expect(out).toContain("8 h");
    expect(out).not.toContain("Temporada");
    expect(out).not.toContain("N/D");
    expect(html(createElement(DatosClaveBlock, { rows: [] }))).toBe("");
  });

  it("REQ-10816 / REQ-11197: «En breve» sale con su título, también en FREETOUR (con su permiso), y nunca nombra al operador", () => {
    const out = html(createElement(EnBreveBlock, { text: briefText(f), heading: briefHeading(f.lang) }));
    expect(out).toContain("En breve");
    expect(out).toContain("Un día en el glaciar.");
    expect(out).not.toContain(f.operator!);
    expect(html(createElement(EnBreveBlock, { text: briefText({ ...f, provider: "freetour" }), heading: briefHeading("es") }))).toContain("Un día en el glaciar.");
    expect(html(createElement(EnBreveBlock, { text: briefText({ ...f, brief: "", provider: "freetour" }), heading: briefHeading("es") }))).toBe("");
  });
});

describe("REQ-11070 (pedido de ficha C2): «En breve» con «Ver más»", () => {
  it("REQ-11070: con resto, el bloque pinta la primera parte y el resto en un «Ver más» nativo (sin JavaScript); sin resto, sin «Ver más»", () => {
    const out = html(createElement(EnBreveBlock, { text: "Primera oración.", rest: "Segunda oración.", moreLabel: "Ver más", heading: "En breve" }));
    expect(out).toContain("Primera oración.");
    expect(out).toContain("<details");
    expect(out).toContain("<summary");
    expect(out).toContain("Ver más");
    expect(out).toContain("Segunda oración.");
    expect(html(createElement(EnBreveBlock, { text: "Solo esto.", heading: "En breve" }))).not.toContain("<details");
  });
});

describe("REQ-11065 (pedido de ficha M1 y C2): datos clave como fila con íconos", () => {
  it("REQ-11065: cada dato lleva su ícono y todos van en una sola fila que se acomoda (la edad de niño ya no queda suelta en una casilla)", () => {
    const out = html(createElement(DatosClaveBlock, { rows: keyFactsRows(f.facts, f.lang, { cancellationHours: 24 }) }));
    expect(out).toContain('data-fila="datos-clave"');
    expect(out.match(/data-icono=/g)).toHaveLength(6);
    expect(out).toContain('data-dato="edades"');
    expect(out).toContain("Gratis hasta 24 h antes");
    expect(out).not.toContain("grid-cols-2");
  });
});
