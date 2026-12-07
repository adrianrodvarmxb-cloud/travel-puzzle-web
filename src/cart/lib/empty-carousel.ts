/** REQ-11142: tarjetas del carrusel de /arma-tu-viaje sin reserva con la regla 60 % pago / 40 % free (REQ-014). Puro. */
import { mixRecommendations } from "@/booking/lib/recommendations";
import { nonFreetourFirst, type ProviderOf } from "@/tours/lib/orden-origen";

// REQ-11142, REQ-11145: con `orden` (ORDEN_NO_FREETOUR_PRIMERO), en cada lado primero lo que no es FREETOUR (Regla A).
export function emptyStateCarousel<C extends { price: { free: boolean } | null; providerId?: string | null; kind?: string | null }>(
  cards: C[],
  n = 10,
  opts: { orden?: boolean } = {},
): C[] {
  const ord = (xs: C[]) => (opts.orden ? nonFreetourFirst(xs, (x): ProviderOf => ({ providerId: x.providerId, kind: x.kind })) : xs);
  return mixRecommendations(ord(cards.filter((c) => !c.price?.free)), ord(cards.filter((c) => c.price?.free)), n);
}
