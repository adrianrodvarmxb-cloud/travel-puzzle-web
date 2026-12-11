import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GarantiasBlock } from "@/components/ficha/blocks/GarantiasBlock";
import { fichaEjemplo } from "./fixtures";
import { fichaViews, type PageViewsInput } from "./page-views";
import { bookedWithAndOperatedLabel, soldAndOperatedLabel } from "./operator";

// REQ-11189 (PO, 11-12-2026, «Línea discreta al final»; reemplaza a REQ-11118 en la ficha): el operador se dice una sola
// vez, al final de la ficha (pie de garantías), con la marca que vende: «Vendido por Travel Puzzle · Operado por X».
const flags: PageViewsInput["flags"] = { bookings: true, paidTours: true, directPurchase: false, milaEnabled: true, freetourFaqEnabled: false, cartEnabled: false, cardHold: false };
const input = (f = fichaEjemplo()): Omit<PageViewsInput, "visitorCountry" | "fx"> => ({
  f, prefill: {}, whatsapp: "5215512345678", flags, reviews: { items: [], total: 0 }, transport: [], kiwitaxi: null, others: { paid: [], free: [], includePaid: true },
});

describe("REQ-11189: «Vendido por Travel Puzzle · Operado por X» al final de la ficha", () => {
  it("REQ-11189: la etiqueta en es y en; sin operador o si menciona a la plataforma, null", () => {
    expect(soldAndOperatedLabel("Tangol Tours", "es")).toBe("Vendido por Travel Puzzle · Operado por Tangol Tours");
    expect(soldAndOperatedLabel("Tangol Tours", "en")).toBe("Sold by Travel Puzzle · Operated by Tangol Tours");
    expect(soldAndOperatedLabel(null, "es")).toBeNull();
    expect(soldAndOperatedLabel("  ", "es")).toBeNull();
  });

  it("REQ-11189: el pie de garantías la trae y «Información importante» ya no", () => {
    const v = fichaViews(input());
    expect(v.garantias?.view.sellerLine).toBe("Vendido por Travel Puzzle · Operado por Operador de ejemplo");
    expect(v["informacion-importante"]?.view?.operatorLine ?? null).toBeNull();
    const html = renderToStaticMarkup(createElement(GarantiasBlock, { view: v.garantias!.view }));
    expect(html).toContain("data-vendido");
    expect(html).toContain("Vendido por Travel Puzzle · Operado por Operador de ejemplo");
  });

  // REQ-11209 (PO, 11-12-2026, tras revisar el cumplimiento con FREETOUR): Travel Puzzle no cobra los tours de FREETOUR.
  it("REQ-11209: FREETOUR dice «Reserva con Travel Puzzle · Operado por X», nunca «Vendido por», y una sola vez", () => {
    expect(bookedWithAndOperatedLabel("Somos Escocia", "es")).toBe("Reserva con Travel Puzzle · Operado por Somos Escocia");
    expect(bookedWithAndOperatedLabel("Somos Escocia", "en")).toBe("Book with Travel Puzzle · Operated by Somos Escocia");
    expect(bookedWithAndOperatedLabel("FREETOUR.com", "es")).toBeNull();
    const f = fichaEjemplo(); f.provider = "freetour"; f.operator = "Somos Escocia";
    const v = fichaViews(input(f));
    expect(v.garantias?.view.sellerLine).toBe("Reserva con Travel Puzzle · Operado por Somos Escocia");
    expect(v.garantias?.view.sellerLine).not.toContain("Vendido");
    expect(v["informacion-importante"]?.view?.operatorLine ?? null).toBeNull();
  });

  it("REQ-11189: sin operador no sale la línea", () => {
    const f = fichaEjemplo(); f.operator = null;
    const v = fichaViews(input(f));
    expect(v.garantias?.view.sellerLine ?? null).toBeNull();
    expect(renderToStaticMarkup(createElement(GarantiasBlock, { view: v.garantias!.view }))).not.toContain("data-vendido");
  });
});
