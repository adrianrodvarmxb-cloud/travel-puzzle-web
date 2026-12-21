/**
 * REQ-11701 (dictamen 21-12-2026, condiciones 5 y 6): sesión de Stripe que solo verifica la tarjeta para cobrar las
 * piezas del mismo viaje. Sin casilla de «guardar para después»: Stripe deja la tarjeta con `allow_redisplay=limited`.
 */
export interface OpcionesSesion { customer: string; folio: string; totalMxn: number; successUrl: string; cancelUrl: string; version: string }

const mxn = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// REQ-11701
export function paramsSesionAutorizacion(o: OpcionesSesion): Record<string, string> {
  if (!/^cus_[A-Za-z0-9]+$/.test(o.customer)) throw new Error("Stripe: cliente inválido");
  if (!(o.totalMxn > 0)) throw new Error("Autorización sin total");
  return {
    mode: "setup",
    currency: "mxn",
    customer: o.customer,
    success_url: o.successUrl,
    cancel_url: o.cancelUrl,
    "consent_collection[payment_method_reuse_agreement][position]": "hidden",
    "custom_text[submit][message]": `Autorizas a Travel Puzzle a cobrar cada servicio de tu viaje ${o.folio}, hasta $${mxn(o.totalMxn)} MXN en total, cuando su prestador lo confirme. No la usaremos para nada más.`,
    "metadata[folio]": o.folio,
    "metadata[uso]": "mismo_viaje",
    "setup_intent_data[metadata][folio]": o.folio,
    "setup_intent_data[metadata][texto_version]": o.version,
    "setup_intent_data[metadata][total_mxn]": o.totalMxn.toFixed(2),
    "setup_intent_data[metadata][uso]": "mismo_viaje",
  };
}
