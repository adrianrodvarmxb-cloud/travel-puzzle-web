// REQ-10910: barra fija de precio y reserva en celular (ficha única de viajes, decisión 25).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MobileBar } from "@/components/ficha/panel/MobileBar";
import { fichaEjemplo } from "./fixtures";
import { mobileBarView } from "./mobile-bar";
import { panelPlan } from "./panel-plan";
import { panelView, type PanelContext, type PanelView } from "./panel-view";

const ctx: PanelContext = { whatsapp: "5215512345678", prefill: {}, visitorCountry: null, fx: null, cartEnabled: false, milaEnabled: false, localCurrency: true };
const panel = (over: Partial<ReturnType<typeof fichaEjemplo>> = {}): PanelView => {
  const f = { ...fichaEjemplo(), ...over };
  return panelView(f, panelPlan(f, { bookings: false, paidTours: false, directPurchase: false }), ctx);
};

describe("REQ-10910: barra fija en celular para viajes", () => {
  it("REQ-10910: con precio, la barra lleva el precio «desde» del proveedor, su ruta de precio local y el botón al panel; sin precio, solo el botón", () => {
    const con = mobileBarView(panel(), "es");
    expect(con).toMatchObject({ href: "#reserva", cta: expect.any(String) });
    expect(con?.priceText).toMatch(/USD/);
    expect(con?.localUrl).toMatch(/^\/api\/precio-local\?/);
    const sin = mobileBarView(panel({ price: null }), "es");
    expect(sin?.priceText).toBeNull();
    expect(sin?.cta).toBeTruthy();
    expect(mobileBarView(panel(), "en")?.cta).not.toBe(mobileBarView(panel(), "es")?.cta);
  });

  it("REQ-10910: el componente pinta la barra con el ancla #reserva y el precio marcado para la moneda local; sin vista, nada", () => {
    const html = renderToStaticMarkup(createElement(MobileBar, { view: mobileBarView(panel(), "es") }));
    expect(html).toContain('data-barra-celular');
    expect(html).toContain('href="#reserva"');
    expect(html).toContain('data-precio-local');
    expect(renderToStaticMarkup(createElement(MobileBar, { view: null }))).toBe("");
  });
});

describe("REQ-11074 (pedido de ficha F2): el mismo precio «desde» en celular y en escritorio", () => {
  it("REQ-11074: la barra de celular lleva exactamente el precio del panel de escritorio (misma cifra, misma regla), con la misma fuente", () => {
    for (const p of [panel(), panel({ price: { amount: 52, currency: "USD", per: "person" } }), panel({ price: { amount: 87, currency: "GBP", per: "person" } })]) {
      expect(mobileBarView(p, "es")?.priceText).toBe(p.price?.text ?? null);
      expect(mobileBarView(p, "es")?.localUrl).toBe(p.price?.localUrl ?? null);
    }
    const bar = renderToStaticMarkup(createElement(MobileBar, { view: mobileBarView(panel(), "es") }));
    expect(bar).toMatch(/data-barra-precio(="true")? class="font-display/);
    expect(bar).not.toMatch(/font-(mono|data)/);
  });
});

describe("REQ-11458: nota corta en la barra del celular", () => {
  it("REQ-11458: la barra lleva solo «Equivale a €84 EUR» (sin «· Precio final en pesos») para que no se corte", async () => {
    const { notaBarra } = await import("./mobile-bar");
    expect(notaBarra("Equivale a €84 EUR · Precio final en pesos")).toBe("Equivale a €84 EUR");
    expect(notaBarra("Pagadero en pesos al tipo de cambio del día")).toBe("Pagadero en pesos al tipo de cambio del día");
    expect(notaBarra(null)).toBeNull();
  });
});
