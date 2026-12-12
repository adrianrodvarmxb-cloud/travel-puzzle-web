/** Reglas para cobrar o liberar una retención al confirmar con el proveedor (REQ-3483). Puro. */

/** $20,000 MXN: desde aquí Mila pide el OK del PO por WhatsApp aunque todo coincida. */
export const PO_APPROVAL_CENTAVOS = 2_000_000;

export type NeedsPoReason = "date_changed" | "people_changed" | "price_changed" | "amount_over_limit" | "ambiguous";

export interface HeldRequest { date: string; adults: number; children: number; infants: number; amount: number; currency: string; heldCentavos: number }
export interface ProviderConfirmation { date: string; adults: number; children: number; infants: number; amount: number; currency: string; ambiguous?: boolean }

export type CaptureDecision = { action: "capture" } | { action: "needs_po"; reasons: NeedsPoReason[] };

/**
 * REQ-11321: tolerancia de precio al cobrar. El cliente paga lo cotizado al reservar (como los referentes): se captura la
 * retención tal cual. Auditoría del 12-12-2026 (REQ-11322, corrida 48947645406, 10 tours, 76 cotizaciones en ModoTest):
 * el total que Tangol confirma difiere del cotizado en el sitio en casi todos los casos por centavos EN AMBOS SENTIDOS
 * (GetTourRates trae tarifas redondeadas; MakeBooking suma con decimales): de −1.36 a +0.75 USD, nunca más de 1 %.
 * Regla: misma moneda y diferencia (hacia arriba o hacia abajo) de hasta 1 % o 1 unidad, lo que sea mayor → cobra sola;
 * otra moneda o una diferencia mayor → OK del PO (puede ser otro producto, otra fecha o una tarifa mal cargada).
 */
export const TOLERANCIA_PCT = 0.01;
export const TOLERANCIA_MIN = 1;
/** @deprecated nombres de la primera versión (solo a la baja, 2 %); se conservan para no romper importaciones. */
export const TOLERANCIA_BAJA_PCT = TOLERANCIA_PCT;
export const TOLERANCIA_BAJA_MIN = TOLERANCIA_MIN;
// REQ-11321
export function precioCambio(req: Pick<HeldRequest, "amount" | "currency">, conf: Pick<ProviderConfirmation, "amount" | "currency">): boolean {
  if (conf.currency !== req.currency) return true;
  const diferencia = Math.abs(conf.amount - req.amount);
  return diferencia > Math.max(TOLERANCIA_MIN, req.amount * TOLERANCIA_PCT) + 1e-9;
}

// REQ-3483: Mila cobra sola solo si la confirmación coincide en fecha, personas y precio, no es ambigua y el cobro es menor de $20,000 MXN.
export function decideCapture(req: HeldRequest, conf: ProviderConfirmation, poApproved: boolean): CaptureDecision {
  if (poApproved) return { action: "capture" };
  const reasons: NeedsPoReason[] = [];
  if (conf.date !== req.date) reasons.push("date_changed");
  if (conf.adults !== req.adults || conf.children !== req.children || conf.infants !== req.infants) reasons.push("people_changed");
  if (precioCambio(req, conf)) reasons.push("price_changed");
  if (conf.ambiguous) reasons.push("ambiguous");
  if (req.heldCentavos >= PO_APPROVAL_CENTAVOS) reasons.push("amount_over_limit");
  return reasons.length ? { action: "needs_po", reasons } : { action: "capture" };
}
