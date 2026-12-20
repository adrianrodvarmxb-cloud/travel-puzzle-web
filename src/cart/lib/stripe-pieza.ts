import type { CartItem } from "./item";

export interface SesionPiezaInput {
  item: CartItem;
  nombre: string;
  montoCentavos: number;
  moneda: string;
  clienteStripe: string | null;
  urls: { successUrl: string; cancelUrl: string };
}

// REQ-11701 (PR 2 de 4): una sesión de Stripe Checkout por pieza, retenida (captura manual).
// La casilla de guardar la tarjeta es la de Stripe (sin marcar, D15); con el cliente ya creado
// Stripe rellena la tarjeta guardada y el pago queda en un toque.
export function sesionPieza({ item, nombre, montoCentavos, moneda, clienteStripe, urls }: SesionPiezaInput): Record<string, string> {
  if (!Number.isInteger(montoCentavos) || montoCentavos <= 0) throw new Error("monto inválido");
  if (!/^[A-Za-z]{3}$/.test(moneda)) throw new Error("moneda inválida");
  if (!item.cartId) throw new Error("pieza sin carrito");
  if (clienteStripe !== null && !clienteStripe.startsWith("cus_")) throw new Error("cliente de Stripe inválido");
  return {
    mode: "payment",
    ...(clienteStripe ? { customer: clienteStripe } : { customer_creation: "always" }),
    "saved_payment_method_options[payment_method_save]": "enabled",
    "payment_intent_data[capture_method]": "manual",
    "payment_intent_data[metadata][cartId]": item.cartId,
    "payment_intent_data[metadata][itemId]": item.id,
    "line_items[0][price_data][currency]": moneda.toLowerCase(),
    "line_items[0][price_data][unit_amount]": String(montoCentavos),
    "line_items[0][price_data][product_data][name]": `${nombre} · ${item.chargedBy}`,
    "line_items[0][quantity]": "1",
    "metadata[cartId]": item.cartId,
    "metadata[itemId]": item.id,
    success_url: urls.successUrl,
    cancel_url: urls.cancelUrl,
  };
}

type MetodoStripe = { created?: number; allow_redisplay?: string; card?: { brand?: string; last4?: string } };

// REQ-11701: la tarjeta que mostramos en el botón «Pagar con tu tarjeta •••• NNNN»: la más nueva con permiso.
export function tarjetaMasNueva(respuesta: unknown): { marca: string; ultimos4: string } | null {
  const data = (respuesta as { data?: MetodoStripe[] })?.data;
  if (!Array.isArray(data)) return null;
  const t = data
    .filter((m) => m.allow_redisplay === "always" && m.card?.brand && /^\d{4}$/.test(m.card.last4 ?? ""))
    .sort((a, b) => (b.created ?? 0) - (a.created ?? 0))[0];
  return t ? { marca: t.card!.brand!, ultimos4: t.card!.last4! } : null;
}
