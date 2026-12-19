import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LineaVisitante, MontoVisitante } from "./MonedaVisitante";

describe("REQ-11458: precio en la moneda del visitante sin errores de hidratación (INC-001)", () => {
  it("REQ-11458: el servidor pinta exactamente el texto en pesos y la línea del proveedor (el navegador convierte después)", () => {
    expect(renderToStaticMarkup(createElement(MontoVisitante, { text: "Desde MXN $1,849" }))).toBe("Desde MXN $1,849");
    expect(renderToStaticMarkup(createElement(LineaVisitante, { text: "Equivale a €84 EUR", main: "Desde MXN $1,849" }))).toBe("Equivale a €84 EUR");
  });
});
