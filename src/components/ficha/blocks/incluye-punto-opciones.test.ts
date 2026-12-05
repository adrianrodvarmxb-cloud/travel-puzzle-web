import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IncluyeBlock } from "./IncluyeBlock";
import { PuntoEncuentroBlock } from "./PuntoEncuentroBlock";
import { OpcionesBlock } from "./OpcionesBlock";
import { addonCards } from "@/ficha/lib/addons";
import { includesView, meetingView, optionCards, optionsHeading, practicalText } from "@/ficha/lib/practical-view";
import { fichaEjemplo } from "@/ficha/lib/fixtures";

const f = fichaEjemplo();
const r = renderToStaticMarkup;
const H = { incluye: practicalText("incluye", "es"), noIncluye: practicalText("noIncluye", "es") };
const T = { heading: practicalText("puntoDeEncuentro", "es"), directions: practicalText("comoLlegar", "es"), zone: practicalText("zona", "es"), zoneNote: practicalText("zonaNota", "es") };

describe("Bloques 10, 11 y 12 de la ficha única", () => {
  it("REQ-10828: dos columnas con las dos listas; una sola si falta la otra; nada sin listas", () => {
    expect(r(createElement(IncluyeBlock, { view: includesView(f.includes, f.excludes), headings: H }))).toContain('data-columnas="2"');
    const one = r(createElement(IncluyeBlock, { view: includesView(f.includes, []), headings: H }));
    expect(one).toContain('data-columnas="1"');
    expect(one).not.toContain("No incluye");
    expect(r(createElement(IncluyeBlock, { view: includesView([], []), headings: H }))).toBe("");
  });

  it("REQ-10829: exacto con mapa y «Cómo llegar»; zona sin botón; solo texto sin mapa; sin dato no pinta", () => {
    const map = createElement("div", { "data-mapa": "1" });
    const ex = r(createElement(PuntoEncuentroBlock, { view: meetingView({ kind: "exact", lat: -50.3, lng: -72.2, title: "Muelle" }), text: T }, map));
    expect(ex).toContain("Cómo llegar");
    expect(ex).toContain('data-mapa="1"');
    const zone = r(createElement(PuntoEncuentroBlock, { view: meetingView({ kind: "zone", lat: -50.3, lng: -72.2, radiusM: 1500, title: null }), text: T }, map));
    expect(zone).toContain("Zona aproximada");
    expect(zone).not.toContain("Cómo llegar");
    const txt = r(createElement(PuntoEncuentroBlock, { view: meetingView(f.meeting), text: T }, map));
    expect(txt).toContain("Hoteles céntricos");
    expect(txt).not.toContain("data-mapa");
    expect(r(createElement(PuntoEncuentroBlock, { view: meetingView({ kind: "none", title: null }), text: T }))).toBe("");
  });

  it("REQ-10830: tarjetas por opción con precio final; oculto con una sola opción", () => {
    expect(r(createElement(OpcionesBlock, { cards: optionCards(f.options, f.lang), heading: practicalText("opciones", "es") }))).toBe("");
    const out = r(createElement(OpcionesBlock, {
      cards: optionCards([
        { id: "con", name: "Con traslado desde el hotel", price: { amount: 120, currency: "USD", per: "person" }, transferIncluded: true, startTime: "08:00" },
        { id: "sin", name: "Sin traslado", price: { amount: 98, currency: "USD", per: "person" }, transferIncluded: false, startTime: null },
      ], "es"),
      heading: practicalText("opciones", "es"),
    }));
    expect(out.match(/data-opcion=/g)).toHaveLength(2);
    expect(out).toContain("USD $120 por persona");
    expect(out).toContain("Con traslado · 08:00");
    expect(out).not.toContain("data-precio-local");
  });

  it("REQ-10881: los adicionales se pintan aparte (`data-adicional`) con precio final; sin adicionales ni opciones, nada", () => {
    expect(r(createElement(OpcionesBlock, { cards: [], heading: "x", addons: [] }))).toBe("");
  });

  it("REQ-10997 (pedido de ficha D2/F7): cuatro salidas del mismo tour son UNA tarjeta con etiquetas de hora, bajo «Horarios de salida», sin «09:0009:00»", () => {
    const t = "Navegación Canal Beagle e Isla de los Lobos";
    const cards = optionCards([
      { id: "68", name: `${t} · 09:00`, price: null, transferIncluded: null, startTime: "09:00" },
      { id: "3786", name: `${t} · 10:00`, price: null, transferIncluded: null, startTime: "10:00" },
      { id: "3787", name: `${t} · 15:00`, price: null, transferIncluded: null, startTime: "15:00" },
      { id: "69", name: `${t} · 14:00`, price: null, transferIncluded: null, startTime: "14:00" },
    ], "es");
    const out = r(createElement(OpcionesBlock, { cards, heading: optionsHeading(cards, "es") }));
    expect(out).toContain("Horarios de salida");
    expect((out.match(/data-opcion=/g) ?? []).length).toBe(1);
    expect(out).toContain("data-salidas");
    for (const h of ["09:00", "10:00", "14:00", "15:00"]) expect(out).toContain(`>${h}<`);
    expect(out).not.toMatch(/09:0009:00|· 09:00/);
    expect(out).not.toContain("N/D");
  });

  it("REQ-10881: los adicionales se pintan aparte (`data-adicional`) con precio final; sin adicionales ni opciones, nada (continuación)", () => {
    const out = r(createElement(OpcionesBlock, {
      cards: [],
      heading: practicalText("opciones", "es"),
      addons: addonCards([
        { id: "ind", kind: "single-room", name: "Habitación individual", price: { amount: 250, currency: "USD", per: "person" }, season: null, note: null },
        { id: "q", kind: "optional", name: "A cotizar", price: null, season: null, note: null },
      ], "es", { localCurrency: true }),
    }));
    expect(out.match(/data-adicional=/g)).toHaveLength(1);
    expect(out).toContain("Habitación individual");
    expect(out).toContain("USD $250 por persona");
    expect(out).toContain("data-precio-local");
    expect(out).not.toContain("A cotizar");
  });

  it("REQ-10879: con `localUrl` el precio de cada opción se pinta con el texto del servidor y marcado para que el navegador pida el local", () => {
    const out = r(createElement(OpcionesBlock, {
      cards: optionCards([
        { id: "con", name: "Con traslado", price: { amount: 120, currency: "USD", per: "person" }, transferIncluded: true, startTime: null },
        { id: "sin", name: "Sin traslado", price: { amount: 98, currency: "USD", per: "person" }, transferIncluded: false, startTime: null },
        { id: "libre", name: "Solo guía", price: null, transferIncluded: null, startTime: null },
      ], "es", { localCurrency: true }),
      heading: practicalText("opciones", "es"),
    }));
    expect(out.match(/data-precio-local="servidor"/g)).toHaveLength(2);
    expect(out).toContain("USD $120 por persona");
    expect(out).toContain("USD $98 por persona");
    expect(out).not.toContain("N/D");
  });
});
