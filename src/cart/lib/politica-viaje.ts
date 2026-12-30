import { verPolitica } from "@/proveedores/lib/cancelacion-respaldo";
import { policyLines, politicaConRespaldo } from "@/trips/lib/cancel-policy";
import { tripCopy } from "@/trips/lib/copy";
import type { CartLang } from "./copy";
import { granLujoConTabla } from "@/proveedores/lib/gran-lujo"; // REQ-12423

export interface GranLujoEnCarrito { granLujo: true }

/** La política completa del viaje, con todos sus tramos, como sale en su ficha: es lo que el cliente acepta. */
// REQ-11701: null = no se autoriza en el carrito. Si el operador fija el importe caso por caso, va por la reserva directa.
export function politicaDeViaje(t: { id: string; agencyId?: string | null; cancellation: Parameters<typeof politicaConRespaldo>[0] }, idioma: CartLang): string | GranLujoEnCarrito | null {
  if (granLujoConTabla(t.id)) return { granLujo: true }; // REQ-12423: el texto se arma con la fecha y el monto de la línea
  if (verPolitica(t.id)) return null;
  return policyLines(politicaConRespaldo(t.cancellation, { tripId: t.id, agencyId: t.agencyId ?? null }), tripCopy(idioma), idioma).join(" ").trim() || null;
}
