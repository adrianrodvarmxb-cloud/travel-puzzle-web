/** Retención en tarjeta al solicitar (REQ-3482). Dependencias por parámetro (I/O fuera). */
import { holdApplies, safeCheckoutUrl } from "./lib/hold";
import type { LinkResult } from "./service";
import type { PayCurrency, PaymentKind } from "./lib/checkout";
import { agenciaPermite } from "@/proveedores/lib/publicacion";

export interface HoldDeps {
  holdFlag: string | undefined; stripeFlag: string | undefined;
  /** `agencyId`: la agencia del viaje (Trip.agencyId); null si el viaje es propio de Travel Puzzle. */
  findByRef(ref: string): Promise<{ id: string; kind: string; estimate: number | null; currency: PayCurrency; agencyId?: string | null } | null>;
  /** REQ-11438: candado de publicación (por omisión, el registro real de altas). */
  permiteRetener?: (agencyId: string | null | undefined) => boolean;
  createHold(input: { requestId: string; amount: number; currency: PayCurrency; kind: PaymentKind; hold: true; cancelPath?: string | null }): Promise<LinkResult>;
}

/**
 * REQ-3482: si aplica, crea el checkout con la tarjeta en retención por el total del viaje y devuelve su URL.
 * Devuelve null cuando no aplica o algo falla: la solicitud ya quedó guardada y sigue como hoy (nunca se tumba).
 */
// REQ-11382: `o.volver` = la ficha de donde salió (para el cancel_url de Stripe).
export async function startRequestHold(ref: string, d: HoldDeps, o: { volver?: string | null } = {}): Promise<{ url: string } | null> {
  if (!holdApplies({ holdFlag: d.holdFlag, stripeFlag: d.stripeFlag, kind: "reserva", estimate: 1 })) return null;
  try {
    const req = await d.findByRef(ref);
    if (!req || !holdApplies({ holdFlag: d.holdFlag, stripeFlag: d.stripeFlag, kind: req.kind, estimate: req.estimate })) return null;
    // REQ-11438 (decisión 48, REQ-10625): sin permiso de «reservar» la agencia no retiene tarjeta; la solicitud sigue como cotización.
    const permiteRetener = d.permiteRetener ?? ((a) => agenciaPermite(a, "reservar"));
    if (!permiteRetener(req.agencyId ?? null)) {
      console.warn(`[retencion] ${ref}: candado de publicación, la agencia ${req.agencyId} no tiene permiso de reservar`);
      return null;
    }
    const r = await d.createHold({ requestId: req.id, amount: req.estimate as number, currency: req.currency, kind: "total", hold: true, ...(o.volver ? { cancelPath: o.volver } : {}) });
    if (!r.ok) return null;
    const url = safeCheckoutUrl(r.url);
    return url ? { url } : null;
  } catch (e) {
    console.error(`[retencion] ${ref}:`, (e as Error).message);
    return null;
  }
}
