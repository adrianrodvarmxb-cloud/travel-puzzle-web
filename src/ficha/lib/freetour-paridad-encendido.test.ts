// REQ-11079, REQ-11080: defectos hallados en la comparación vieja vs nueva de FREETOUR (REQ-10911, 5-12-2026; capturas de
// producción contra el preview del PR con FICHA_UNICA_FREETOUR_ENABLED = "preview").
import { describe, expect, it } from "vitest";
import { fichaEjemplo } from "./fixtures";
import { fichaViews, type PageViewsInput } from "./page-views";
import { tagProviderReviews } from "./closing-view";

const flags: PageViewsInput["flags"] = { bookings: true, paidTours: true, directPurchase: false, milaEnabled: true, freetourFaqEnabled: false, cartEnabled: false, cardHold: false };
const input = (over: Partial<PageViewsInput> = {}): PageViewsInput => ({
  f: fichaEjemplo(), prefill: {}, whatsapp: "5215512345678", visitorCountry: "MX", fx: null, flags,
  reviews: { items: [], total: 0 }, transport: [], kiwitaxi: null, others: { paid: [], free: [], includePaid: true },
  ...over,
});
const freetour = (chargedBy: "none" | "provider") => ({ ...fichaEjemplo(), provider: "freetour", booking: { mode: "calendar" as const, chargedBy, leadHours: null } });

describe("REQ-11079: «Cómo funciona tu reserva» no promete el flujo de solicitud y liga de Stripe en FREETOUR", () => {
  it("REQ-11079: en un free tour y en un tour de pago de FREETOUR no salen los pasos genéricos (48 h, Stripe); la cancelación sí", () => {
    for (const chargedBy of ["none", "provider"] as const) {
      const v = fichaViews(input({ f: freetour(chargedBy) }));
      expect(v.condiciones?.view.howSteps, chargedBy).toEqual([]);
      expect(JSON.stringify(v.condiciones?.view)).not.toMatch(/Stripe|48 horas/);
      expect(v.condiciones?.view.cancellation).not.toBeNull();
    }
  });
  it("REQ-11079: los demás proveedores conservan sus pasos", () => {
    expect(fichaViews(input()).condiciones?.view.howSteps).toEqual([]); // REQ-11461 (PO 16 dic 2026): ningún proveedor lleva «Cómo funciona tu reserva»
  });
});

describe("REQ-11080: las reseñas del tour de FREETOUR salen en el bloque 18 (la plantilla vieja las muestra)", () => {
  const reviews = [
    { id: "r1", author: "Ana", title: "Muy bien", text: "Gran guía", rating: 5, date: "2026-11-01" },
    { id: "r2", author: "Luis", title: "Bien", text: "Interesante", rating: 4, date: "2026-10-01" },
  ] as unknown as PageViewsInput["reviews"]["items"];

  it("REQ-11080: sin etiqueta de proveedor (como llegan de la caché de reseñas) hoy no salen; etiquetadas, sí", () => {
    const sin = fichaViews(input({ f: freetour("none"), reviews: { items: reviews, total: 96 } }));
    expect(sin.resenas?.view).toBeNull();
    const con = fichaViews(input({ f: freetour("none"), reviews: { items: tagProviderReviews(reviews, "freetour"), total: 96 } }));
    expect(con.resenas?.view?.items).toHaveLength(2);
    expect(con.resenas?.view?.totalText).toContain("96");
  });

  it("REQ-11080: la etiqueta no cambia una reseña propia (verificada) ni a las que ya traen proveedor", () => {
    const mixed = [{ ...reviews[0], verified: true }, { ...reviews[1], provider: "tangol" }] as unknown as PageViewsInput["reviews"]["items"];
    const out = tagProviderReviews(mixed, "freetour");
    expect(out[0]).toMatchObject({ verified: true, provider: "freetour" });
    expect(out[1]).toMatchObject({ provider: "tangol" });
    expect(tagProviderReviews(reviews, null)).toEqual(reviews);
  });
});
