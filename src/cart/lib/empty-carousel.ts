/** REQ-11142: tarjetas del carrusel de /arma-tu-viaje sin reserva con la regla 60 % pago / 40 % free (REQ-014). Puro. */
import { mixRecommendations } from "@/booking/lib/recommendations";

// REQ-11142
export function emptyStateCarousel<C extends { price: { free: boolean } | null }>(cards: C[], n = 10): C[] {
  return mixRecommendations(cards.filter((c) => !c.price?.free), cards.filter((c) => c.price?.free), n);
}
