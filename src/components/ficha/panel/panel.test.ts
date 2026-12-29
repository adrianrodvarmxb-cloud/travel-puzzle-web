import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PricePanel } from "./PricePanel";
import { BookingControl, type BookingControlSlotProps } from "./BookingControl";
import { PaymentNote } from "./PaymentNote";
import { AddToTripButton } from "./AddToTripButton";
import { AdvisorLink } from "./AdvisorLink";
import { TipGuideNote } from "./TipGuideNote";
import { PaidPolicyPanelNote } from "./PaidPolicyPanelNote";
import { FichaMobileAdd, FichaPanel } from "../FichaPanel";
import { panelView, type PanelContext } from "@/ficha/lib/panel-view";
import { panelPlan, type PanelFlags } from "@/ficha/lib/panel-plan";
import { fichaEjemplo } from "@/ficha/lib/fixtures";
import type { FichaModel } from "@/ficha/lib/model";

const r = renderToStaticMarkup;
const on: PanelFlags = { bookings: true, paidTours: true, directPurchase: true };
const off: PanelFlags = { bookings: false, paidTours: false, directPurchase: false };
const ctx: PanelContext = { visitorCountry: null, fx: null, whatsapp: "5215512345678", prefill: {}, milaEnabled: true, cartEnabled: true };
const build = (f: FichaModel, flags: PanelFlags) => panelView(f, panelPlan(f, flags), ctx);
const Calendario = ({ plan }: BookingControlSlotProps) => createElement("div", { "data-cal": plan.chargedBy }, "calendario");
const Formulario = () => createElement("form", null, "formulario");

describe("Panel de reserva de la ficha única (componentes)", () => {
  it("REQ-10852: precio, moneda del cargo y cancelación; el control va como children; sin precio no hay fila", () => {
    const v = build(fichaEjemplo(), off);
    const out = r(createElement(PricePanel, { price: v.price, cancellation: v.cancellation }, createElement("span", null, "hijo")));
    expect(out).toContain('data-panel="reserva"');
    expect(out).toContain("se cobra en USD");
    expect(out).toContain("data-cancelacion");
    expect(out).toContain("hijo");
    const vacio = r(createElement(PricePanel, { price: null, cancellation: null }));
    expect(vacio).not.toContain("data-precio");
    expect(vacio).not.toContain("N/D");
  });

  it("REQ-10853: monta el control del plan; si no está registrado o el plan cae al asesor, monta el asesor (LSP, INC-020)", () => {
    const f = { ...fichaEjemplo(), booking: { mode: "calendar" as const, chargedBy: "travelpuzzle" as const, leadHours: null } };
    const fallback = createElement("p", null, "asesor");
    const plan = panelPlan(f, on);
    const cal = r(createElement(BookingControl, { plan, lang: "es", controls: { calendar: Calendario, "request-form": Formulario }, fallback }));
    expect(cal).toContain('data-control="calendar"');
    expect(cal).toContain('data-cal="travelpuzzle"');
    const sin = r(createElement(BookingControl, { plan, lang: "es", controls: { "request-form": Formulario }, fallback }));
    expect(sin).toContain('data-control="advisor"');
    expect(sin).toContain("asesor");
    const apagado = r(createElement(BookingControl, { plan: panelPlan(f, off), lang: "es", controls: { calendar: Calendario }, fallback }));
    expect(apagado).not.toContain("calendario");
    const pedido = r(createElement(BookingControl, { plan: panelPlan(fichaEjemplo(), off), lang: "es", controls: { "request-form": Formulario }, fallback }));
    expect(pedido).toContain("<form>formulario</form>");
  });

  it("REQ-10854: texto de pago con su clave; null no pinta", () => {
    const v = build({ ...fichaEjemplo(), booking: { mode: "purchase", chargedBy: "travelpuzzle", leadHours: null } }, on);
    expect(r(createElement(PaymentNote, { view: v.payment }))).toBe('<p data-pago="pay-now" class="text-sm text-[#E3E9F7]">Pagas USD 98 al reservar.</p>');
    expect(r(createElement(PaymentNote, { view: null }))).toBe("");
  });

  it("REQ-10921: la guía de propina se pinta en el panel con título, sugerido y consejos; null no pinta nada", () => {
    const guia = { title: "¿Cómo funciona un free tour?", intro: "Reservar no cuesta.", amount: "€10 a €15 por persona", amountLabel: "Sugerido en este destino", tips: ["Paga en efectivo al terminar el recorrido.", "Lleva billetes chicos o cambio."] };
    const out = r(createElement(TipGuideNote, { view: guia }));
    expect(out).toContain("data-propina");
    expect(out).toContain("¿Cómo funciona un free tour?");
    expect(out).toContain("Sugerido en este destino");
    expect(out).toContain("€10 a €15 por persona");
    expect(out).toContain("Lleva billetes chicos o cambio.");
    expect(out).not.toContain("N/D");
    expect(r(createElement(TipGuideNote, { view: null }))).toBe("");
    const sinMonto = r(createElement(TipGuideNote, { view: { ...guia, amount: null } }));
    expect(sinMonto).not.toContain("Sugerido en este destino");
  });
  it("REQ-10855 REQ-11458: «Agregar a mi viaje» con la referencia y «Por cotizar» sin monto cuando no hay precio", () => {
    const out = r(createElement(AddToTripButton, { view: build({ ...fichaEjemplo(), price: null }, off).addToTrip }));
    expect(out).toContain('data-agregar="por-cotizar"');
    expect(out).toContain('data-ref="ejemplo-1"');
    expect(out).toContain("Agregar a mi viaje");
    expect(out).toContain("Por cotizar");
    expect(out).not.toContain("USD");
    expect(r(createElement(AddToTripButton, { view: null }))).toBe("");
  });

  it("REQ-10856: Mila con el contexto; en FREETOUR el asesor; compacto sin título", () => {
    const mila = r(createElement(AdvisorLink, { view: build(fichaEjemplo(), off).advisor }));
    expect(mila).toContain('data-ayuda="mila"');
    expect(mila).toContain("https://wa.me/5215512345678");
    expect(mila).toContain("Apártalo por WhatsApp");
    const ft = r(createElement(AdvisorLink, { view: build({ ...fichaEjemplo(), provider: "freetour" }, off).advisor, compact: true }));
    expect(ft).toContain('data-ayuda="asesor"');
    expect(ft).not.toContain("Mila");
    expect(ft).not.toContain("Apártalo");
    // REQ-11788: bajo otro control la ayuda va con contorno; el rojo es solo de «Reservar» (UX-02).
    expect(ft).not.toContain("bg-[#C12909]");
    expect(mila).toContain("bg-[#C12909]");
    expect(r(createElement(AdvisorLink, { view: null }))).toBe("");
  });

  it("REQ-10874: con `localUrl` el precio se pinta con el texto del servidor y marcado para que el navegador pida el local; sin ella, texto plano", () => {
    const v = panelView(fichaEjemplo(), panelPlan(fichaEjemplo(), off), { ...ctx, localCurrency: true });
    const out = r(createElement(PricePanel, { price: v.price, cancellation: null }));
    expect(out).toContain("se cobra en USD");
    expect(out).toContain('data-precio-local="servidor"');
    const plano = r(createElement(PricePanel, { price: build(fichaEjemplo(), off).price, cancellation: null }));
    expect(plano).toContain("se cobra en USD");
    expect(plano).not.toContain("data-precio-local");
  });
});

// REQ-10925: registro de controles por ficha: el calendario en vivo solo para FREETOUR; Tangol y el resto, vacío (asesor).
import { fichaControls } from "./controls";
describe("REQ-10925: controles registrados para la ficha", () => {
  it("REQ-10925: un free tour con reserva por calendario registra `calendar`; Tangol u otro proveedor no registra nada y el panel cae al asesor", () => {
    const ft = { provider: "freetour", id: "cl1", externalRef: "30042", slug: "free-tour", lang: "es" as const, booking: { mode: "calendar" as const, chargedBy: "none" as const, leadHours: null } };
    expect(Object.keys(fichaControls(ft))).toEqual(["calendar"]);
    expect(fichaControls({ ...ft, provider: "tangol" })).toEqual({});
    expect(fichaControls({ ...fichaEjemplo() })).toEqual({});
    const plan = panelPlan({ ...fichaEjemplo(), provider: "freetour", price: null, booking: ft.booking }, on);
    const fallback = createElement("a", null, "asesor");
    expect(r(createElement(BookingControl, { plan, lang: "es", controls: fichaControls({ ...fichaEjemplo(), provider: "tangol" }), fallback }))).toContain("asesor");
  });

  // REQ-11326: Tangol con el flujo único encendido registra `request-form` con el botón «Reservar» hacia /reservar/<slug>.
  it("REQ-11326: Tangol con el flujo encendido registra el botón «Reservar» hacia /reservar/<slug>; apagado, nada (asesor)", () => {
    const tg = { ...fichaEjemplo(), provider: "tangol", externalRef: "48042", slug: "recoleta", booking: { mode: "request" as const, chargedBy: "travelpuzzle" as const, leadHours: 48 } };
    expect(fichaControls(tg)).toEqual({});
    expect(fichaControls(tg, { reserveFlowOn: false })).toEqual({});
    const controls = fichaControls(tg, { reserveFlowOn: true });
    expect(Object.keys(controls)).toEqual(["request-form"]);
    const plan = panelPlan(tg, off);
    const out = r(createElement(BookingControl, { plan, lang: "es", controls, fallback: createElement("p", null, "asesor") }));
    expect(out).toContain('data-control="request-form"');
    expect(out).toContain('id="disponibilidad"'); // REQ-11327: ancla para la barra de celular
    expect(out).toContain('href="/reservar/recoleta"');
    expect(out).toContain(">Lo quiero<");
    expect(out).not.toContain("asesor");
    // Un partido (asesor) o FREETOUR nunca reciben el botón de Tangol (INC-020).
    expect(fichaControls({ ...tg, booking: { mode: "advisor", chargedBy: "none", leadHours: null } }, { reserveFlowOn: true })).toEqual({});
  });

  it("REQ-10922: el aviso de política de pago de FREETOUR se pinta en el panel bajo el texto de pago; null no pinta nada", () => {
    const pago = build({ ...fichaEjemplo(), provider: "freetour", price: { amount: 20, currency: "EUR", per: "person" }, booking: { mode: "calendar", chargedBy: "provider", leadHours: null } }, on);
    const out = r(createElement(PaidPolicyPanelNote, { view: pago.paidPolicy }));
    expect(out).toContain("data-politica-pago");
    expect(out).toContain("24 h");
    expect(out).toContain("reembolso de tu pago es automático");
    expect(out).toContain("euros (EUR)");
    expect(out).not.toContain("N/D");
    expect(r(createElement(PaidPolicyPanelNote, { view: null }))).toBe("");
    const panel = r(createElement(FichaPanel, { panel: pago, lang: "es", controls: { calendar: Calendario } }));
    expect(panel.indexOf("data-politica-pago")).toBeGreaterThan(panel.indexOf("data-pago="));
  });

  it("REQ-11163: con `cart` el panel y el cuerpo en celular montan «Agregar» del carrito en servidor; sin carrito encendido, nada", () => {
    const v = build(fichaEjemplo(), off);
    const cart = { source: "tour" as const, slug: "lago-escondido", lang: "es" as const };
    const panel = r(createElement(FichaPanel, { panel: v, lang: "es", controls: {}, cart }));
    expect(panel).toContain('data-carrito="servidor"');
    expect(panel).toContain(`data-ref="${v.addToTrip!.ref}"`);
    expect(r(createElement(FichaMobileAdd, { panel: v, cart }))).toContain('data-carrito="servidor"');
    expect(r(createElement(FichaPanel, { panel: v, lang: "es", controls: {} }))).not.toContain("data-agregar");
    const apagado = panelView(fichaEjemplo(), panelPlan(fichaEjemplo(), off), { ...ctx, cartEnabled: false });
    expect(r(createElement(FichaPanel, { panel: apagado, lang: "es", controls: {}, cart }))).not.toContain("data-agregar");
    expect(r(createElement(FichaMobileAdd, { panel: apagado, cart }))).toBe("");
  });
});

describe("REQ-11967: la condición del precio no se junta con «Desde»", () => {
  it("REQ-11967: con condición, el panel la dice arriba y no antepone «Desde»; sin ella, sí", () => {
    const price = { text: "MXN $1,000", desde: "Desde" };
    const con = r(createElement(PricePanel, { price: { ...price, condicion: "Precio más bajo, en grupo de 4 personas:" }, cancellation: null }));
    expect(con).toContain("Precio más bajo, en grupo de 4 personas:");
    expect(con).not.toContain("Desde ");
    expect(r(createElement(PricePanel, { price, cancellation: null }))).toContain("Desde MXN $1,000");
  });
});
