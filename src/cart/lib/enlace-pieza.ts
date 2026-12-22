/**
 * REQ-11701 (dictamen 21-12-2026, punto 3 y condición 4): si el banco rechaza el único intento, el cliente paga esa
 * pieza con su clic en una sesión de Stripe (mode=payment) por el monto exacto, que vence a las 24 horas.
 */
export interface EnlacePieza { customer: string; folio: string; itemId: string; servicio: string; montoMxn: number; now: Date; siteUrl: string }

/** Stripe acepta un vencimiento de hasta 24 h; se deja un margen de 5 min para que un reloj desfasado no la rechace. */
export const VIGENCIA_ENLACE_S = 24 * 3600 - 300;

// REQ-11701
export function paramsEnlacePieza(o: EnlacePieza): Record<string, string> {
  if (!/^cus_[A-Za-z0-9]+$/.test(o.customer)) throw new Error("Stripe: cliente inválido");
  const centavos = Math.round(o.montoMxn * 100);
  if (!(centavos > 0)) throw new Error("Enlace de pago sin monto");
  const base = o.siteUrl.replace(/\/+$/, "");
  return {
    mode: "payment",
    customer: o.customer,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "mxn",
    "line_items[0][price_data][unit_amount]": String(centavos),
    "line_items[0][price_data][product_data][name]": o.servicio.slice(0, 120),
    expires_at: String(Math.floor(o.now.getTime() / 1000) + VIGENCIA_ENLACE_S),
    success_url: `${base}/arma-tu-viaje?pagado=${encodeURIComponent(o.folio)}`,
    cancel_url: `${base}/arma-tu-viaje`,
    "metadata[uso]": "pieza_carrito",
    "metadata[folio]": o.folio,
    "metadata[pieza]": o.itemId,
    "payment_intent_data[metadata][uso]": "pieza_carrito",
    "payment_intent_data[metadata][folio]": o.folio,
    "payment_intent_data[metadata][pieza]": o.itemId,
  };
}
