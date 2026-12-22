import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DEFAULT_REGISTRY, hubModel } from "@/companions/lib/registry";
import { ComplementsHub } from "@/components/companions/ComplementsHub";
import { hubIn, trasladosCopy } from "./hub-copy";

const es = hubModel(DEFAULT_REGISTRY, { whatsapp: "525536490320", citiesByEntry: { bigbus: ["Londres", "Roma"] } });
const cards = (l: string) => hubIn(es, l).flatMap((g) => g.cards);

describe("REQ-11784: /traslados en los 6 idiomas", () => {
  it("REQ-11784: en español queda igual que antes", () => {
    expect(hubIn(es, "es")).toBe(es);
    expect(trasladosCopy("xx").h1).toBe("Transporte para tu viaje");
  });

  it.each(["en", "pt", "fr", "it", "de"])("REQ-11784: en %s ningún grupo, título, descripción, sello ni botón se queda en español", (l) => {
    const orig = es.flatMap((g) => g.cards);
    cards(l).forEach((c, i) => {
      expect(c.title, c.id).not.toBe(orig[i].title);
      expect(c.description, c.id).not.toBe(orig[i].description);
      expect(c.chargedByLabel, c.id).not.toBe(orig[i].chargedByLabel);
      // «Traslado privado» se escribe igual en portugués.
      c.highlights.forEach((h, j) => { if (!(l === "pt" && h === "Traslado privado")) expect(h, `${c.id} ${h}`).not.toBe(orig[i].highlights[j]); });
      if (!(l === "pt" && c.cta.kind === "widget")) expect(c.cta.label, c.id).not.toBe(orig[i].cta.label);
      expect(c.provider).toBe(orig[i].provider);
    });
    hubIn(es, l).forEach((g, i) => { if (!(l === "pt" && g.title === "Transporte")) expect(g.title).not.toBe(es[i].title); });
  });

  it("REQ-11784: los enlaces de afiliado no cambian y el del catálogo no saca al cliente de su idioma", () => {
    const url = (l: string, id: string) => { const c = cards(l).find((x) => x.id === id)!.cta; return "url" in c ? c.url : null; };
    expect(url("en", "holafly")).toBe(url("es", "holafly"));
    expect(url("de", "gettransfer")).toBe(url("es", "gettransfer"));
    expect(url("en", "bigbus")).toBe("#transporte-turistico");
  });

  it("REQ-11784: la tarjeta pintada en inglés trae sus etiquetas", () => {
    const html = renderToStaticMarkup(createElement(ComplementsHub, { groups: hubIn(es, "en"), transferWidgetSrc: "x", labels: trasladosCopy("en").labels, lang: "en" }));
    expect(html).toContain("Available in 2 cities");
    expect(html).toContain("5% off with code TRAVELPUZZLE");
    expect(html).toContain("You book it with Holafly");
    expect(html).not.toMatch(/Disponible en|Incluye|Lo reservas|Ver opciones/);
  });
});
