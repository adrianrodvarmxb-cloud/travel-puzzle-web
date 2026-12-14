import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TripByDay } from "./TripByDay";
import { itineraryView } from "@/cart/lib/itinerary-view";
import { itineraryByDay, totalsByCurrency, type ServerCartLine } from "@/cart/lib/server-store";

const line = (o: Partial<ServerCartLine>): ServerCartLine => ({
  ref: "tangol-1", date: "2027-01-16", adults: 2, children: 0, kind: "experiencia", provider: "tangol", title: "Lago Escondido",
  quote: false, amount: 240, currency: "USD", addedAt: "2026-12-11T10:00:00Z", ...o,
});
const view = (lines: ServerCartLine[]) => itineraryView({ ok: true, lines, days: itineraryByDay(lines), ...totalsByCurrency(lines) }, "es");

describe("«Tu viaje por día» (componente, REQ-11163)", () => {
  it("REQ-11163: días, piezas con «Quitar», total y piezas por cotizar; sin proveedor", () => {
    const out = renderToStaticMarkup(createElement(TripByDay, { view: view([line({}), line({ ref: "bb-2", date: "2027-01-17", quote: true, amount: null, currency: null })]) }));
    expect(out).toContain("Tu viaje por día");
    expect(out).toContain('data-dia="2027-01-16"');
    expect(out).toContain("sábado 16 de enero de 2027");
    expect(out).toContain('data-quitar="tangol-1|2027-01-16"');
    expect(out).toContain("Total: USD $240");
    expect(out).toContain("1 pieza por cotizar");
    expect(out).not.toContain("tangol\"");
  });

  it("REQ-11163: carrito vacío = la sección no sale", () => {
    expect(renderToStaticMarkup(createElement(TripByDay, { view: view([]) }))).toBe("");
  });
});
