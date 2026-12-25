import { verPolitica } from "@/proveedores/lib/cancelacion-respaldo";
import { policyLines, politicaConRespaldo } from "@/trips/lib/cancel-policy";
import { tripCopy } from "@/trips/lib/copy";
import type { CartLang } from "./copy";

/** La política completa del viaje, con todos sus tramos, como sale en su ficha: es lo que el cliente acepta. */
// REQ-11701: null = no se autoriza en el carrito. Si el operador fija el importe caso por caso, va por la reserva directa.
export function politicaDeViaje(t: { id: string; agencyId?: string | null; cancellation: Parameters<typeof politicaConRespaldo>[0] }, idioma: CartLang): string | null {
  if (verPolitica(t.id)) return null;
  return policyLines(politicaConRespaldo(t.cancellation, { tripId: t.id, agencyId: t.agencyId ?? null }), tripCopy(idioma), idioma).join(" ").trim() || null;
}
