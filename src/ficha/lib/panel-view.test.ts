import { describe, expect, it } from "vitest";
import { panelView, type PanelContext } from "./panel-view";
import { mobileBarView } from "./mobile-bar";
import { panelPlan, type PanelFlags } from "./panel-plan";
import { fichaEjemplo } from "./fixtures";
import { advisorConfirmation } from "./payment-copy";
import type { FichaModel } from "./model";

const off: PanelFlags = { bookings: false, paidTours: false, directPurchase: false };
const on: PanelFlags = { bookings: true, paidTours: true, directPurchase: true };
const ctx = (extra: Partial<PanelContext> = {}): PanelContext => ({
  visitorCountry: null, fx: null, whatsapp: "5215512345678", prefill: {}, milaEnabled: true, cartEnabled: true, ...extra,
});
const ficha = (extra: Partial<FichaModel> = {}): FichaModel => ({ ...fichaEjemplo(), ...extra });
const view = (f: FichaModel, flags: PanelFlags, c = ctx()) => panelView(f, panelPlan(f, flags), c);

describe("Panel de reserva de la ficha única (vista pura)", () => {
  it("REQ-10851: precio con la moneda del cargo y cancelación resumida junto al precio (decisiones 32 y 34)", () => {
    const v = view(ficha(), off);
    expect(v.price!.text).toBe("USD $98 por persona · se cobra en USD");
    expect(v.cancellation).toBe("Cancelación gratis hasta 48 h"); // REQ-10998 (pedido de ficha D3): etiqueta corta junto al precio
    const mx = view(ficha(), off, ctx({ visitorCountry: "MX", fx: { base: "USD", date: "2026-11-21", rates: { MXN: 18.2 } } }));
    expect(mx.price!.text).toBe("MXN $1,838 por persona"); // REQ-11211: lo cobra Stripe → pesos finales con el 3 % (98 × 18.2 × 1.03)
    expect(mx.price!.note).toBe("Equivale a $98 USD · Precio final en pesos"); // REQ-11211 + PO 16 dic
    expect(view(ficha({ price: null }), off).price).toBeNull();
    expect(view(ficha({ cancellation: null }), off).cancellation).toBeNull();
  });

  it("REQ-10851: sin dato no hay «N/D» en ninguna parte del panel", () => {
    const v = view(ficha({ price: null, cancellation: null }), off, ctx({ whatsapp: null, cartEnabled: false }));
    expect(JSON.stringify(v)).not.toContain("N/D");
    expect(v.advisor).toBeNull();
    expect(v.addToTrip).toBeNull();
  });

  it("REQ-10854: texto de pago por clave del plan; ningún proveedor recibe el texto de otro (INC-020)", () => {
    expect(view(ficha({ booking: { mode: "request", chargedBy: "travelpuzzle", leadHours: null } }), on).payment!.text).toBe(advisorConfirmation("es"));
    const tip = view(ficha({ provider: "freetour", price: { amount: 0, currency: "EUR", per: "person" }, booking: { mode: "calendar", chargedBy: "none", leadHours: null } }), on);
    expect(tip.plan.paymentNote).toBe("tip-at-end");
    expect(tip.payment!.text).toBe("Al final de la experiencia, deja al guía la propina que consideres justa.");
    const checkout = view(ficha({ provider: "freetour", price: { amount: 20, currency: "EUR", per: "person" }, booking: { mode: "calendar", chargedBy: "provider", leadHours: null } }), on);
    expect(checkout.payment!.text).toBe("Pagas EUR 20 al reservar.");
    const tangol = view(ficha({ provider: "tangol", booking: { mode: "calendar", chargedBy: "travelpuzzle", leadHours: null } }), on);
    expect(tangol.payment!.text).toBe("Pagas USD 98 al reservar.");
    expect(tangol.payment!.text).not.toContain("propina");
    expect(view(ficha({ booking: { mode: "calendar", chargedBy: "travelpuzzle", leadHours: null } }), off).payment!.text).toBe(advisorConfirmation("es"));
  });

  it("REQ-10855 REQ-11458: «Agregar a mi viaje» en toda ficha; sin precio va «por cotizar»; con precio fijo, con precio aunque no se cobre en línea", () => {
    const req = view(ficha(), off).addToTrip!;
    expect(req.quote).toBe(false); // REQ-11458 (PO, 17 dic 2026, opción 1)
    expect(req.label).toBe("Agregar a mi viaje");
    expect(req.note).toBeNull();
    expect(view(ficha({ price: null }), off).addToTrip!.note).toBe("Por cotizar");
    expect(req.ref).toBe("ejemplo-1");
    const paid = view(ficha({ booking: { mode: "purchase", chargedBy: "travelpuzzle", leadHours: null } }), on).addToTrip!;
    expect(paid.quote).toBe(false);
    expect(paid.note).toBeNull();
    expect(view(ficha(), off, ctx({ cartEnabled: false })).addToTrip).toBeNull();
    expect(view({ ...ficha(), lang: "en" }, off).addToTrip!.label).toBe("Add to my trip");
  });

  // REQ-11726: el carrito no acepta FREETOUR (REQ-11163, REQ-11660); el botón siempre respondía «ya no está disponible».
  it("REQ-11726: una ficha de FREETOUR (a propina o de pago) no ofrece «Agregar a mi viaje»; los demás proveedores sí", () => {
    for (const amount of [0, 20]) {
      expect(view(ficha({ provider: "freetour", price: { amount, currency: "EUR", per: "person" }, booking: { mode: "calendar", chargedBy: "none", leadHours: null } }), on).addToTrip).toBeNull();
    }
    expect(view(ficha({ provider: "tangol" }), on).addToTrip).not.toBeNull();
  });

  it("REQ-11332: Tangol con el flujo único encendido: «pagas en línea y confirmación de inmediato», sin «48 h por WhatsApp» ni «Por cotizar»", () => {
    const v = view(ficha({ provider: "tangol", booking: { mode: "request", chargedBy: "travelpuzzle", leadHours: 24 } }), { ...on, onlineRequest: true });
    expect(v.payment!.key).toBe("pay-online-instant");
    expect(v.payment!.text).toBe("Pagas en línea con tarjeta y recibes la confirmación de inmediato por correo.");
    expect(v.payment!.text).not.toMatch(/48|WhatsApp|asesor/i);
    expect(v.addToTrip!.quote).toBe(false);
    expect(v.addToTrip!.note).toBeNull();
    const apagado = view(ficha({ provider: "tangol", booking: { mode: "request", chargedBy: "travelpuzzle", leadHours: 24 } }), { ...on, onlineRequest: false });
    expect(apagado.payment!.text).toBe(advisorConfirmation("es"));
    expect(apagado.addToTrip!.note).toBeNull(); // REQ-11458: con precio fijo, nunca «Por cotizar»
  });

  it("REQ-11788: con la autorización de FREETOUR (REQ-11205) su ayuda también es Mila; con Mila apagada, el asesor", () => {
    const ft = ficha({ provider: "freetour" });
    expect(view(ft, off, ctx({ milaFreetour: true })).advisor).toMatchObject({ kind: "mila", cta: "Escribir a Mila" });
    expect(view(ft, off, ctx({ milaFreetour: true, milaEnabled: false })).advisor!.kind).toBe("asesor");
  });

  it("REQ-10856: acceso a Mila en el panel (decisión 43); en FREETOUR sin autorización, el asesor por WhatsApp (decisión 42)", () => {
    const v = view(ficha(), off);
    expect(v.advisor!.kind).toBe("mila");
    expect(v.advisor!.cta).toBe("Escribir a Mila");
    expect(decodeURIComponent(v.advisor!.href)).toContain("código ejemplo-1");
    const ft = view(ficha({ provider: "freetour" }), off);
    expect(ft.advisor!.kind).toBe("asesor");
    expect(ft.advisor!.cta).toBe("Escribir por WhatsApp");
    expect(view(ficha(), off, ctx({ milaEnabled: false })).advisor!.kind).toBe("asesor");
    expect(v.advisor!.title).toBe("Apártalo por WhatsApp");
  });

  it("REQ-10921: la guía de propina va al panel solo cuando la ficha la trae y no tiene precio (con reservas encendidas o con el asesor); con precio o sin guía, null", () => {
    const guia = { title: "¿Cómo funciona un free tour?", intro: "Reservar no cuesta.", amount: "€10 a €15 por persona", amountLabel: "Sugerido en este destino", tips: ["Paga en efectivo al terminar el recorrido."] };
    const free: FichaModel = { ...fichaEjemplo(), price: null, options: [], booking: { mode: "calendar", chargedBy: "none", leadHours: null }, tipGuide: guia };
    const on: PanelFlags = { bookings: true, paidTours: true, directPurchase: true };
    const v = panelView(free, panelPlan(free, on), ctx());
    expect(v.payment?.key).toBe("tip-at-end");
    expect(v.tipGuide).toEqual(guia);
    expect(panelView(free, panelPlan(free, off), ctx()).tipGuide).toEqual(guia); // con el asesor también, como hoy
    const sinGuia = panelView({ ...free, tipGuide: null }, panelPlan(free, off), ctx());
    expect(sinGuia.tipGuide).toBeNull();
    const pagado: FichaModel = { ...fichaEjemplo(), tipGuide: guia };
    expect(panelView(pagado, panelPlan(pagado, off), ctx()).tipGuide).toBeNull();
  });
  it("REQ-10874: con LOCAL_CURRENCY_ENABLED el precio lleva la ruta de /api/precio-local (sin país en el HTML); apagada o gratis, no", () => {
    const v = view(ficha(), off, ctx({ localCurrency: true }));
    expect(v.price!.text).toBe("USD $98 por persona · se cobra en USD");
    expect(v.price!.localUrl).toBe("/api/precio-local?amount=98&currency=USD&per=person&lang=es&cobro=stripe"); // REQ-11211
    expect(view(ficha(), off, ctx({ localCurrency: false })).price!.localUrl).toBeNull();
    expect(view(ficha(), off).price!.localUrl).toBeNull();
    expect(view(ficha({ price: { amount: 0, currency: "EUR", per: "person" } }), off, ctx({ localCurrency: true })).price!.localUrl).toBeNull();
  });
});

describe("REQ-10897: cancelación junto al precio", () => {
  it("REQ-10897: con horas, el resumen; sin horas pero con texto real («No reembolsable»), ese texto; sin dato, nada (nunca «none»)", () => {
    expect(view(ficha({ cancellation: { hours: 48, text: null } }), off).cancellation).toContain("48");
    expect(view(ficha({ cancellation: { hours: null, text: "No reembolsable" } }), off).cancellation).toBe("No reembolsable");
    expect(view(ficha({ cancellation: { hours: null, text: "  " } }), off).cancellation).toBeNull();
    expect(view(ficha({ cancellation: null }), off).cancellation).toBeNull();
  });

  it("REQ-10922: un tour de FREETOUR de pago lleva el aviso de política de pago de hoy (cancelación, reembolso confirmado y cargo en euros por un tercero); free tour, Tangol o asesor, null", () => {
    const pago = view(ficha({ provider: "freetour", price: { amount: 20, currency: "EUR", per: "person" }, booking: { mode: "calendar", chargedBy: "provider", leadHours: null } }), on);
    expect(pago.paidPolicy).not.toBeNull();
    expect(pago.paidPolicy!.payment).toBeNull(); // el monto ya va en el texto de pago del panel
    expect(pago.paidPolicy!.cancel).toContain("24 h");
    expect(pago.paidPolicy!.noShow).toContain("reembolso de tu pago es automático");
    expect(pago.paidPolicy!.chargeNote).toContain("euros (EUR)");
    const en = view(ficha({ lang: "en", provider: "freetour", price: { amount: 20, currency: "EUR", per: "person" }, booking: { mode: "calendar", chargedBy: "provider", leadHours: null } }), on);
    expect(en.paidPolicy!.chargeNote).toContain("euros (EUR)");
    expect(en.paidPolicy!.noShow).toContain("refunded automatically");
    // Sin dato (sin precio o sin moneda del cargo), nada.
    expect(view(ficha({ provider: "freetour", price: null, booking: { mode: "calendar", chargedBy: "provider", leadHours: null } }), on).paidPolicy).toBeNull();
    // Free tour (propina), Tangol y el asesor no lo llevan: es la política de FREETOUR.
    expect(view(ficha({ provider: "freetour", price: { amount: 0, currency: "EUR", per: "person" }, booking: { mode: "calendar", chargedBy: "none", leadHours: null } }), on).paidPolicy).toBeNull();
    expect(view(ficha({ provider: "tangol", booking: { mode: "calendar", chargedBy: "travelpuzzle", leadHours: null } }), on).paidPolicy).toBeNull();
    expect(view(ficha({ provider: "freetour", price: { amount: 20, currency: "EUR", per: "person" }, booking: { mode: "calendar", chargedBy: "provider", leadHours: null } }), off).paidPolicy).toBeNull();
  });
});

describe("REQ-12351: «Desde» cuando el precio de la ficha es el más bajo", () => {
  const op = (id: string, amount: number) => ({ id, name: id, price: { amount, currency: "USD", per: "person" as const }, transferIncluded: null, startTime: null });
  const con = (provider: string, montos: number[], lang: FichaModel["lang"] = "es") => {
    const v = view(ficha({ provider, lang, price: { amount: 199, currency: "USD", per: "person" }, options: montos.map((m, k) => op(`o${k}`, m)) }), off);
    const m = mobileBarView(v, lang);
    // Lo que se lee: el prefijo (si hay) más el texto del precio, en el panel y en la barra.
    return [[v.price!.desde, v.price!.text], [m?.desde, m?.priceText]].map((x) => x.filter(Boolean).join(" ").match(/\b(Desde|Ab) /g)?.length ?? 0);
  };
  it("REQ-12351: opciones con precios distintos dicen «Desde» en el panel y la barra; con uno solo, no; Tangol siempre", () => {
    expect(con("agencia", [404, 199])).toEqual([1, 1]);
    expect(con("agencia", [404, 199], "de")).toEqual([1, 1]);
    expect(con("agencia", [199, 199])).toEqual([0, 0]);
    expect(con("tangol", [])).toEqual([1, 1]);
  });
});
