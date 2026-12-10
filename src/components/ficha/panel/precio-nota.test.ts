// REQ-11148: el panel muestra el precio sin «aprox.» y la nota chica del tipo de cambio debajo.
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PricePanel } from "./PricePanel";

describe("REQ-11148: nota del tipo de cambio en el panel de precio", () => {
  it("REQ-11148: con nota, se pinta debajo del precio; sin nota, solo el precio", () => {
    const con = renderToStaticMarkup(createElement(PricePanel, { price: { text: "MXN $632 por persona", note: "Se cobra en USD $32. El monto en MXN puede variar según el tipo de cambio." }, cancellation: null }));
    expect(con).toContain("MXN $632 por persona");
    expect(con).toMatch(/data-precio-nota[^>]*>Se cobra en USD \$32/);
    expect(con).not.toContain("aprox");
    const sin = renderToStaticMarkup(createElement(PricePanel, { price: { text: "USD $32 por persona · se cobra en USD" }, cancellation: null }));
    expect(sin).not.toContain("data-precio-nota");
  });
  it("REQ-11148: con precio local (localUrl), la nota del servidor sale mientras llega la del visitante", () => {
    const html = renderToStaticMarkup(createElement(PricePanel, { price: { text: "MXN $632 por persona", localUrl: "/api/precio-local?x=1", note: "Se cobra en USD $32. El monto en MXN puede variar según el tipo de cambio." }, cancellation: null }));
    expect(html).toContain("data-precio-nota");
  });
});
