/**
 * REQ-10851, REQ-10854, REQ-10855, REQ-10856 · Ficha única, ola 7: vista del panel de reserva (plan §3, «Panel de reserva
 * en computadora»: precio en la moneda del visitante con la moneda del cargo a la vista, control de reserva, texto de
 * pago, «Agregar a mi viaje» y acceso a Mila o al asesor). Arma lo que pinta cada pieza del panel a partir del modelo,
 * del plan de `panel-plan.ts` (quién cobra y con qué control) y de un contexto que entrega el servidor. Puro: sin I/O,
 * sin banderas (llegan resueltas en `PanelContext`), sin reloj, sin `Intl` (INC-001).
 *
 * - Precio: `local-price.ts` (decisión 32); cancelación como etiqueta corta junto al precio: `cancellationTag` (decisión 34; REQ-10998, pedido de ficha D3).
 * - Texto de pago: uno por clave del plan; ningún texto depende del proveedor (INC-020). Reusa los textos ya firmados:
 *   propina (`tours.tipNote`), pago al reservar y en el punto de encuentro (REQ-097) y el plazo único (REQ-10653).
 * - Guía de propina (REQ-10921, paridad REQ-10911): solo en una ficha sin precio y si la ficha la trae, con cualquier control.
 * - «Agregar a mi viaje» en toda ficha (decisión 23), menos FREETOUR mientras el carrito no lo reciba (REQ-11726); sin cobro en línea la pieza entra «por cotizar», sin monto.
 * - Ayuda: «Mila» en todas las fichas y el asesor por WhatsApp en FREETOUR (decisiones 42 y 43).
 * Si falta el dato, la pieza es null y no se pinta; nunca «N/D».
 */
import { translations } from "@/lib/translations";
import { bookingCopy } from "@/tours/lib/booking-cta";
import { paidPolicy, paidPolicyConfirmed, type ShownPolicy } from "@/tours/lib/paid-policy";
import { FREETOUR_PROVIDER } from "./blocks";
import { cancellationTag } from "./cancellation";
import { milaCta } from "./closing-view";
import { localPrice, localPriceUrl, type FxTable } from "./local-price";
import type { FichaLang, FichaModel } from "./model";
import type { PanelPlan } from "./panel-plan";
import { advisorConfirmation , instantConfirmation } from "./payment-copy";
import type { FichaPrefill } from "./prefill";
import { referenciaFicha, whatsappLink } from "./whatsapp-context";
import { DESDE } from "@/trips/lib/copy-desde";
import type { TipGuide } from "@/tours/lib/tip-guide";
import { cobraElProveedor } from "@/tours/lib/price-label";

/** REQ-11211: lo cobra Travel Puzzle con Stripe en pesos (todo, salvo FREETOUR, que cobra en EUR en su checkout). */
// REQ-11211
export const cobroStripeDe = (f: Pick<FichaModel, "price" | "provider">): boolean => !!f.price && !cobraElProveedor(f.price.currency, f.provider || "agencia");

export interface PanelContext {
  /** País del visitante (lo lee el borde, fuera del HTML en caché). */
  visitorCountry: string | null;
  fx: FxTable | null;
  /** Número de WhatsApp de Travel Puzzle; null = sin acceso a Mila ni asesor. */
  whatsapp: string | null;
  prefill: FichaPrefill;
  /** Mila encendida en la ficha (bandera resuelta por el servidor). */
  milaEnabled: boolean;
  /** REQ-11788: Mila autorizada también en FREETOUR (`FREETOUR_CHATBOT_ENABLED`, REQ-11205). */
  milaFreetour?: boolean;
  /** Carrito encendido (bandera resuelta por el servidor). */
  cartEnabled: boolean;
  /** REQ-10874: LOCAL_CURRENCY_ENABLED resuelta por el servidor; encendida, el navegador pide su precio a `/api/precio-local`. */
  localCurrency?: boolean;
}

/** `text`: lo que va en el HTML (igual para todos). `localUrl` (REQ-10874): ruta para pedir el precio en la moneda del visitante; null = no se pide. */
export interface PriceView { text: string; /** REQ-11967, REQ-11968 */ condicion?: string; /** REQ-12351: «Desde» si es el precio más bajo. */ desde?: string | null; localUrl?: string | null; /** REQ-11148: nota chica del tipo de cambio. */ note?: string | null }
export interface PaymentNoteView { key: PanelPlan["paymentNote"]; text: string }
export interface AddToTripView { label: string; quote: boolean; note: string | null; ref: string }
export interface AdvisorLinkView { kind: "mila" | "asesor"; title: string; cta: string; href: string }

export interface PanelView {
  plan: PanelPlan;
  price: PriceView | null;
  cancellation: string | null;
  /** REQ-12422 */
  tabla?: import("./model").FichaCancellation["tabla"];
  payment: PaymentNoteView | null;
  addToTrip: AddToTripView | null;
  advisor: AdvisorLinkView | null;
  /** REQ-10921: guía de propina del free tour (como en la plantilla vieja); null si la ficha no la trae o no es propina al final. */
  tipGuide: TipGuide | null;
  /** REQ-10922: aviso de política de pago de un tour de FREETOUR de pago (cancelación, reembolso confirmado y cargo en euros por un tercero), como en la plantilla vieja; null en los demás casos. */
  paidPolicy: ShownPolicy | null;
}

const ADD: Record<FichaLang, { label: string; quote: string }> = {
  es: { label: "Agregar a mi viaje", quote: "Por cotizar" },
  en: { label: "Add to my trip", quote: "To be quoted" },
  pt: { label: "Adicionar à minha viagem", quote: "A cotar" },
  fr: { label: "Ajouter à mon voyage", quote: "Sur devis" },
  de: { label: "Zu meiner Reise hinzufügen", quote: "Auf Anfrage" },
  it: { label: "Aggiungi al mio viaggio", quote: "Da quotare" },
};
// REQ-11427: cada idioma del sitio con su texto (antes pt/fr/de/it caían a inglés).
const add = (lang: FichaLang) => ADD[lang] ?? ADD.en;

/** Texto de pago por clave; null si la clave no lleva texto o falta el precio que el texto necesita. */
// REQ-10854
export function paymentNoteText(plan: PanelPlan, f: Pick<FichaModel, "price" | "lang">): string | null {
  const amount = f.price?.amount ?? 0;
  const currency = plan.chargeCurrency ?? f.price?.currency ?? null;
  switch (plan.paymentNote) {
    case "tip-at-end": {
      const t = translations[f.lang] ?? translations.es;
      return t["tours.tipNote"] ?? null;
    }
    case "provider-checkout":
    case "pay-now":
      return amount > 0 && currency ? paidPolicy({ fullPrice: amount, payNow: amount, isPartiallyPaid: false, currency }, f.lang).payment : null;
    case "pay-on-site":
      return amount > 0 && currency ? paidPolicy({ fullPrice: amount, payNow: 0, isPartiallyPaid: false, currency }, f.lang).payment : null;
    case "advisor-confirms":
      return advisorConfirmation(f.lang);
    case "pay-online-instant": // REQ-11332
      return instantConfirmation(f.lang);
    case "none":
      return null;
  }
}

/** REQ-11458 (PO, 17 dic 2026, opción 1): viajes con precio fijo sin cobro en línea van al carrito con su precio (pesos finales + moneda del proveedor), no «por cotizar». false = como antes. */
export const PRECIO_SIN_COBRO_EN_LINEA = true;

/** «Agregar a mi viaje»: por cotizar cuando hay monto pero no se cobra en línea, o no hay precio. */
// REQ-10855
export function addToTripView(f: FichaModel, plan: PanelPlan, cartEnabled: boolean): AddToTripView | null {
  if (!cartEnabled) return null;
  // REQ-11726: el carrito no acepta FREETOUR (REQ-11163, REQ-11660); sin esto el botón siempre fallaba. Se quita esta línea cuando el carrito lo reciba.
  if (f.provider === FREETOUR_PROVIDER) return null;
  const quote = !f.price || (!PRECIO_SIN_COBRO_EN_LINEA && f.price.amount > 0 && plan.chargeCurrency === null); // REQ-11458 (opción 1)
  const c = add(f.lang);
  return { label: c.label, quote, note: quote ? c.quote : null, ref: referenciaFicha(f) };
}

/** Acceso a Mila (o al asesor con Mila apagada o sin autorización de FREETOUR) con el contexto de la ficha (decisión 41). */
// REQ-10856 REQ-11788
export function advisorLinkView(f: FichaModel, c: Pick<PanelContext, "whatsapp" | "prefill" | "milaEnabled" | "milaFreetour">): AdvisorLinkView | null {
  const href = whatsappLink(c.whatsapp, f, c.prefill);
  if (!href) return null;
  const copy = bookingCopy(f.lang);
  const mila = c.milaEnabled && (f.provider !== FREETOUR_PROVIDER || c.milaFreetour === true);
  return { kind: mila ? "mila" : "asesor", title: copy.advisorTitle, cta: mila ? milaCta(f.lang) : copy.advisorCta, href };
}

/** REQ-10921: la guía de propina solo en una ficha sin precio (free tour, como la plantilla vieja con `price === 0`); si no, null. */
// REQ-10921
export function tipGuideView(f: Pick<FichaModel, "tipGuide" | "price">): TipGuide | null {
  return f.price ? null : (f.tipGuide ?? null);
}

/**
 * REQ-10922 (paridad con la plantilla vieja, REQ-10911): un tour de FREETOUR de pago que se cobra en la plataforma del
 * proveedor («provider-checkout») lleva el aviso de política de pago de hoy: cancelación hasta 24 h, el reembolso que
 * FREETOUR confirmó por escrito (`CONFIRMED_REFUND_TEXT`; sin confirmación, esa línea no sale) y el cargo en euros por un
 * tercero (D3/REQ-10651). Sin precio o sin moneda del cargo, null. Free tour, Tangol y el asesor nunca lo llevan (INC-020).
 */
// REQ-10922
export function paidPolicyView(f: Pick<FichaModel, "price" | "lang" | "provider">, plan: PanelPlan): ShownPolicy | null {
  if (f.provider !== FREETOUR_PROVIDER || plan.paymentNote !== "provider-checkout") return null;
  if (!f.price || f.price.amount <= 0 || !plan.chargeCurrency) return null;
  return paidPolicyConfirmed(null, f.lang); // el monto ya va en el texto de pago del panel (REQ-10854)
}

/** REQ-12351: el precio de la ficha es el más bajo cuando sus opciones cuestan distinto; en Tangol, siempre (varía por fecha y personas). */
export const precioDesde = (f: Pick<FichaModel, "price" | "options" | "provider">): boolean =>
  !!f.price && f.price.amount > 0 && (f.provider === "tangol" || f.options.some((o) => o.price && o.price.amount !== f.price!.amount));

/** Vista completa del panel; cada pieza va a su componente (ISP). */
// REQ-10851
export function panelView(f: FichaModel, plan: PanelPlan, c: PanelContext): PanelView {
  const cobroStripe = cobroStripeDe(f); // REQ-11211
  // REQ-11925: con opciones de distinto precio, el grande es el mínimo.
  const from = new Set((f.options ?? []).flatMap((o) => (o.price ? [o.price.amount] : []))).size > 1;
  const price = f.price && { ...f.price, from };
  const lp = price ? localPrice(price, { visitorCountry: c.visitorCountry, fx: c.fx, lang: f.lang, cobroStripe }) : null;
  // REQ-11211: si Stripe cobra en pesos, el texto de pago dice los mismos pesos finales que el precio.
  const enPesos = lp?.charge && lp.charge.currency === "MXN" && f.price && f.price.currency !== "MXN";
  const payPlan = enPesos ? { ...plan, chargeCurrency: plan.chargeCurrency === null ? null : "MXN" } : plan;
  const payF = enPesos && f.price ? { ...f, price: { ...f.price, amount: lp!.charge!.amount, currency: "MXN" } } : f;
  return {
    plan,
    price: f.price && lp
      ? {
          desde: precioDesde(f) && !from ? DESDE[f.lang] ?? DESDE.en : null, // REQ-12351; con `from`, localPrice ya lo trae en el texto
          text: lp.text, note: lp.note ?? null, // REQ-11148
          ...(f.priceFor ? { condicion: f.priceFor } : {}), // REQ-11967, REQ-11968
          localUrl: c.localCurrency && f.price.amount > 0 ? localPriceUrl(price!, f.lang, { cobroStripe }) : null, // REQ-10874, REQ-11211
        }
      : !f.price && f.priceFor ? { text: f.priceFor } : null, // REQ-11963
    // REQ-10897: resumen corto de la política real junto al precio: horas resumidas o, si no, el texto real del producto; sin dato, null.
    ...(f.cancellation?.tabla ? { tabla: f.cancellation.tabla } : {}), // REQ-12422
    cancellation: cancellationTag(f.cancellation?.hours, f.lang) ?? (f.cancellation?.tag?.trim() || null) /* REQ-11331 */ ?? (f.cancellation?.text?.trim() || null), // REQ-10998 (D3): etiqueta corta; la completa va en Condiciones
    payment: ((t) => (t ? { key: plan.paymentNote, text: t } : null))(paymentNoteText(payPlan, payF)), // REQ-11211
    addToTrip: addToTripView(f, plan, c.cartEnabled),
    advisor: advisorLinkView(f, c),
    tipGuide: tipGuideView(f), // REQ-10921
    paidPolicy: paidPolicyView(f, plan), // REQ-10922
  };
}
