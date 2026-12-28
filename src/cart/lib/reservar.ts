/**
 * REQ-12398 · A dónde lleva «Reservar» de una pieza que no se paga en el carrito, con la fecha, las personas y la opción
 * ya elegidas (UX-44: no se vuelve a preguntar). Tangol va a su paso de reserva; los viajes de agencia, al formulario de
 * su ficha. Puro: no lee banderas ni la base.
 */
import { bookingPagePath } from "@/booking/lib/flow-page";
import { prefillQuery } from "@/ficha/lib/prefill";

// REQ-12398
export function hrefReservar(path: string, l: { provider?: string; date: string; adults: number; children: number; optionId?: string }): string {
  const q = prefillQuery({ fecha: l.date, adultos: l.adults, ninos: l.children, opcion: l.optionId });
  const tour = l.provider === "tangol" ? /^\/tours\/([a-z0-9-]+)$/.exec(path)?.[1] : undefined;
  return tour ? `${bookingPagePath(tour)}?${q}` : `${path}?${q}#solicitar`;
}
