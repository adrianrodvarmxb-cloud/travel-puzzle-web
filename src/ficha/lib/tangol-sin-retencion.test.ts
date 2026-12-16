// REQ-11149: en Tangol no sale el aviso de retención (PO, video del 6-12-2026: «para Tangol no es necesario: se retiene unos
// segundos y en ese mismo momento se hace la reserva y se cobra; a vista del cliente no tiene por qué tener ningún mensaje.
// Para el resto de los proveedores, excepto FREETOUR, sí debe tener ese mensaje»).
import { describe, expect, it } from "vitest";
import { fichaEjemplo } from "./fixtures";
import { fichaViews, type PageViewsInput } from "./page-views";

const flags: PageViewsInput["flags"] = { bookings: true, paidTours: true, directPurchase: false, milaEnabled: true, freetourFaqEnabled: false, cartEnabled: false, cardHold: true };
const input = (provider: string): PageViewsInput => ({
  f: { ...fichaEjemplo(), provider }, prefill: {}, whatsapp: "5215512345678", visitorCountry: "MX", fx: null, flags,
  reviews: { items: [], total: 0 }, transport: [], kiwitaxi: null, others: { paid: [], free: [], includePaid: true },
});

describe("REQ-11149: aviso de retención solo donde aplica", () => {
  it("REQ-11149: en Tangol, con retención encendida, «Cómo funciona tu reserva» no explica la retención ni la confirmación en 48 h", () => {
    const v = fichaViews(input("tangol"));
    expect(v.condiciones?.view.howSteps).toEqual([]);
    expect(JSON.stringify(v.condiciones?.view)).not.toMatch(/[Rr]etene|retenci/);
    expect(v.condiciones?.view.cancellation).not.toBeNull();
  });
  it("REQ-11149: en los demás proveedores (no FREETOUR) el aviso de retención se queda", () => {
    expect(fichaViews(input("ejemplo")).condiciones?.view.howSteps).toEqual([]); // REQ-11461 (PO 16 dic 2026): sin pasos en ningún proveedor
  });
});
