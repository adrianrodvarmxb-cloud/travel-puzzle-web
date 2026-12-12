/** Reglas para cobrar o liberar una retención al confirmar con el proveedor (REQ-3483). Puro. */

/** $20,000 MXN: desde aquí Mila pide el OK del PO por WhatsApp aunque todo coincida. */
export const PO_APPROVAL_CENTAVOS = 2_000_000;

export type NeedsPoReason = "date_changed" | "people_changed" | "price_changed" | "amount_over_limit" | "ambiguous";

export interface HeldRequest { date: string; adults: number; children: number; infants: number; amount: number; currency: string; heldCentavos: number }
export interface ProviderConfirmation { date: string; adults: number; children: number; infants: number; amount: number; currency: string; ambiguous?: boolean }

export type CaptureDecision = { action: "capture" } | { action: "needs_po"; reasons: NeedsPoReason[] };

/**
 * REQ-11321: tolerancia de precio al cobrar. El cliente paga lo cotizado al reservar (como los referentes). Si el proveedor
 * confirma MÁS caro (≥ 1 centavo) o en otra moneda, pide OK al PO. Si confirma igual o apenas más barato (hasta 2 % o 1 unidad,
 * lo que sea mayor: redondeos del catálogo, p. ej. USD 15 contra 14.99 de Tangol), cobra sola. Más barato que eso también
 * pide OK (puede ser otro producto o una tarifa mal cargada).
 */
export const TOLERANCIA_BAJA_PCT = 0.02;
export const TOLERANCIA_BAJA_MIN = 1;
// REQ-11321
export function precioCambio(req: Pick<HeldRequest, "amount" | "currency">, conf: Pick<ProviderConfirmation, "amount" | "currency">): boolean {
  if (conf.currency !== req.currency) return true;
  if (conf.amount > req.amount + 0.005) return true;
  const baja = req.amount - conf.amount;
  return baja > Math.max(TOLERANCIA_BAJA_MIN, req.amount * TOLERANCIA_BAJA_PCT) + 1e-9;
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
