/**
 * REQ-104: banderas de «Arma tu viaje». Todo apagado salvo "true" exacto.
 * ARMA_TU_VIAJE_ENABLED: página /arma-tu-viaje y carrusel (apagada = 404, no se pinta nada).
 * CART_PAYMENTS_ENABLED: cobros por adaptador (candado Stripe/pagos, solo con OK del PO).
 * CART_CHECKOUT_ON: pago por pieza del carrito con tarjeta guardada (REQ-11701; encendida por el PO el 24-12-2026).
 *   "preview" = solo se ve la pantalla en versiones sin tráfico, para el OK visual; el botón no autoriza nada.
 * VISA_ENABLED / ETIAS_ENABLED: tarjetas de asesoría de visa y ETIAS (REQ-109).
 */
import { isPreviewHost } from "@/ficha/lib/flags";

export interface CartFlags { enabled: boolean; payments: boolean; checkout: boolean; visa: boolean; etias: boolean }

export function cartFlags(env: Record<string, string | undefined>): CartFlags {
  return {
    enabled: env.ARMA_TU_VIAJE_ENABLED === "true",
    payments: env.CART_PAYMENTS_ENABLED === "true",
    checkout: env.CART_CHECKOUT_ON === "true", // REQ-11701
    visa: env.VISA_ENABLED === "true",
    etias: env.ETIAS_ENABLED === "true",
  };
}

/** La pantalla de «Autorizar y pagar mi viaje». Autorizar de verdad pide `cartFlags().checkout`. */
// REQ-11701
export const pagoVisible = (env: Record<string, string | undefined>, host: string | null | undefined): boolean =>
  cartFlags(env).checkout || (env.CART_CHECKOUT_ON === "preview" && isPreviewHost(host));

/**
 * REQ-11163: «Agregar a mi viaje» y «Tu viaje por día» (carrito en servidor). "true" = en producción; "preview" = solo
 * en versiones sin tráfico (preview de Workers o local) para el OK visual del PO; cualquier otro valor = apagada.
 */
// REQ-11163
export function cartAddOn(env: Record<string, string | undefined>, host: string | null | undefined): boolean {
  const v = (env.CART_ADD_ENABLED ?? "").trim().toLowerCase();
  // REQ-11429: "mila" y "mila-preview" también dejan el carrito en producción (ver `carritoMilaOn` en ./mila).
  return v === "true" || v === "mila" || v === "mila-preview" || (v === "preview" && isPreviewHost(host));
}
