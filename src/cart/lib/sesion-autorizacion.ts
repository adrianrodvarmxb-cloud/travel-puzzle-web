/**
 * REQ-11701 y REQ-12537 (PO, 1-1-2027: «que si retenga al momento»): sesión de Stripe que retiene el monto de la pieza
 * autorizada sin cobrarlo; se cobra cuando su prestador confirma. La tarjeta no se guarda para otras compras.
 */
import { cartLang, type CartLang } from "./copy";
import { mxnTexto, pagoCopy, avisoRetencion } from "./pago-copy";

export interface OpcionesSesion { customer: string; folio: string; totalMxn: number; successUrl: string; cancelUrl: string; version: string; idioma?: string }

const STRIPE_LOCALE: Record<CartLang, string> = { es: "es", en: "en", pt: "pt-BR", fr: "fr", it: "it", de: "de" };

// REQ-11701 REQ-12537
export function paramsSesionAutorizacion(o: OpcionesSesion): Record<string, string> {
  if (!/^cus_[A-Za-z0-9]+$/.test(o.customer)) throw new Error("Stripe: cliente inválido");
  if (!(o.totalMxn > 0)) throw new Error("Autorización sin total");
  const lang = cartLang(o.idioma);
  return {
    mode: "payment",
    "payment_method_types[0]": "card",
    locale: STRIPE_LOCALE[lang],
    customer: o.customer,
    success_url: o.successUrl,
    cancel_url: o.cancelUrl,
    "line_items[0][price_data][currency]": "mxn",
    "line_items[0][price_data][unit_amount]": String(Math.round(o.totalMxn * 100)),
    "line_items[0][price_data][product_data][name]": `Travel Puzzle · ${o.folio}`,
    "line_items[0][quantity]": "1",
    "payment_intent_data[capture_method]": "manual", // REQ-12537: se retiene al momento y se cobra al confirmar
    "custom_text[submit][message]": `${pagoCopy(lang).stripe(o.folio, mxnTexto(o.totalMxn))} ${avisoRetencion(lang)}`,
    "metadata[folio]": o.folio,
    "metadata[uso]": "mismo_viaje",
    "payment_intent_data[metadata][folio]": o.folio,
    "payment_intent_data[metadata][texto_version]": o.version,
    "payment_intent_data[metadata][total_mxn]": o.totalMxn.toFixed(2),
    "payment_intent_data[metadata][uso]": "mismo_viaje",
  };
}
