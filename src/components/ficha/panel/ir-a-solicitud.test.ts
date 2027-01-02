import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IrASolicitud } from "./IrASolicitud";

describe("REQ-10928: botón de reserva arriba en viajes", () => {
  it("REQ-10928: en computadora lleva al formulario y en celular no sale (ahí está la barra fija)", () => {
    const html = renderToStaticMarkup(createElement(IrASolicitud, { cta: "Lo quiero" }));
    expect(html).toContain('href="#solicitar"');
    expect(html).toContain("Lo quiero");
    expect(html).toMatch(/class="hidden lg:block/);
  });
});
