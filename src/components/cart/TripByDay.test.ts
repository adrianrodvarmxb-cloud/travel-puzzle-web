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

describe("Botón «Revisar mi viaje con Mila» (REQ-11431)", () => {
  it("REQ-11431: con enlace sale el botón a Mila; sin enlace no sale", () => {
    const con = renderToStaticMarkup(createElement(TripByDay, { view: view([line({})]), milaHref: "https://wa.me/521?text=Hola" }));
    expect(con).toContain("data-viaje-mila");
    expect(con).toContain("Revisar mi viaje con Mila");
    expect(con).toContain('href="https://wa.me/521?text=Hola"');
    expect(renderToStaticMarkup(createElement(TripByDay, { view: view([line({})]) }))).not.toContain("data-viaje-mila");
  });
});

describe("REQ-11649: «Te armamos tu viaje» y el botón de Mila en el idioma de la página", () => {
  it("REQ-11649: el botón de Mila sale traducido (antes siempre en español)", () => {
    const en = renderToStaticMarkup(createElement(TripByDay, { view: view([line({})]), lang: "en", milaHref: "https://wa.me/521?text=Hi" }));
    expect(en).toContain("Review my trip with Mila");
    expect(en).not.toContain("Revisar mi viaje con Mila");
  });

  it("REQ-11649: el bloque pinta solo los pasos encendidos, numerados en orden", async () => {
    const { TeArmamosTuViaje } = await import("./TeArmamosTuViaje");
    const { teArmamos } = await import("@/cart/lib/te-armamos");
    const out = renderToStaticMarkup(createElement(TeArmamosTuViaje, { view: teArmamos("es", { mila: true, confirma: false }) }));
    expect(out).toContain("Te armamos tu viaje");
    expect(out.match(/data-paso=/g)).toHaveLength(3);
    expect(out).not.toContain("Te confirmamos cada tour");
  });
});

describe("REQ-11650: «Visa y requisitos» en «Tu viaje por día»", () => {
  it("REQ-11650: con países en las piezas sale la sección; sin país, no", () => {
    const con = renderToStaticMarkup(createElement(TripByDay, { view: view([line({ country: "AR" })]) }));
    expect(con).toContain("data-viaje-visa");
    expect(con).toContain("Visa y requisitos de tu viaje");
    expect(renderToStaticMarkup(createElement(TripByDay, { view: view([line({})]) }))).not.toContain("data-viaje-visa");
  });
});
