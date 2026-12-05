/**
 * REQ-11087 · L4 del dictamen legal del sitio (pedido del PO, 30-11-2026): la confirmación, el voucher y los correos
 * de confirmación llevan el nombre del prestador que opera el servicio (la ficha sola no basta). Misma mención que la
 * ficha («Opera en destino: …», decisión 38 y cláusula 1.3 del acuerdo de Tangol); no se muestra otra marca.
 * FREETOUR nunca se nombra (marca blanca, REQ-524): si el nombre lo menciona, no hay operador que mostrar.
 * Puro: sin I/O.
 */
import { cardProvider } from "@/tours/lib/experience-card";

export const OPERATOR_LABEL = "Opera en destino";

export type OperatorSource =
  | { trip: { agencyId: string | null; agencyName: string | null } }
  | { tour: { providerId: string | null; providerTitle: string | null } }
  | null;

/** Nombre del operador para la confirmación; null si no hay (viaje propio, dato vacío o FREETOUR). */
// REQ-11087
export function confirmationOperator(s: OperatorSource): string | null {
  if (!s) return null;
  if ("trip" in s) return s.trip.agencyId ? cardProvider(s.trip.agencyName) : null;
  return cardProvider(s.tour.providerTitle);
}
