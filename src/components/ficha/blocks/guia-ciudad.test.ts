import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { guideNoteFor } from "@/destinations/guias";
import { GuiaCiudadNota } from "./GuiaCiudadNota";

describe("REQ-11913: la guía propia de la ciudad bajo la descripción de la ficha", () => {
  const ruta = "/destinos/fr/paris/un-tour";
  it("REQ-11913: con guía de la ciudad, sale su resumen propio en texto plano y el enlace a la ciudad", () => {
    const n = guideNoteFor(ruta, "es")!;
    expect(n.href).toBe("/destinos/fr/paris");
    const html = renderToStaticMarkup(createElement(GuiaCiudadNota, n));
    expect(html).toContain("<h2");
    expect(html).toContain("París");
    expect(html).toContain('href="/destinos/fr/paris"');
    expect(html).not.toMatch(/\]\(http/);
  });
  it("REQ-11913: sin guía, sin ruta de ciudad o en un idioma sin guía, no sale nada", () => {
    expect(guideNoteFor("/destinos/xx/nada/un-tour", "es")).toBeNull();
    expect(guideNoteFor("/viajes/x/y", "es")).toBeNull();
    expect(guideNoteFor(ruta, "pt")).toBeNull();
  });
});
