/**
 * REQ-11453 (frente #1206; INC-036, reincidencia): estado de una reserva en Tangol consultando primero con el OX solo,
 * luego con OX + folio y al final con el folio (`variantesConsulta`). Raíz del dominio: recibe `getBookingDetails` por
 * parámetro (solo lectura). Si ninguna variante da un estado claro, registra el Status crudo de cada intento.
 * No cancela, no cobra ni reembolsa.
 */
import type { BookingDetailsResult } from "./lib/booking";
import { coincideConfirmacion, etiquetaConsulta, variantesConsulta, type ConsultaReserva } from "./lib/consulta-reserva";

export type ConsultarDetalles = (q: ConsultaReserva) => Promise<BookingDetailsResult>;

// REQ-11453
export async function consultarEstadoTangol(
  get: ConsultarDetalles,
  p: { ref?: string | null; ox?: string | null },
  log: (m: string) => void = (m) => console.warn(m),
): Promise<BookingDetailsResult> {
  const rastro: string[] = [];
  let ultimo: BookingDetailsResult | null = null;
  let error: unknown = null;
  for (const q of variantesConsulta(p.ref, p.ox)) {
    const et = etiquetaConsulta(q);
    try {
      const d = await get(q);
      if (d.status !== "unknown" && coincideConfirmacion(d, p.ox)) return d;
      const otra = d.status !== "unknown" ? ` · respondió por otra confirmación (${d.bookingConfirmation})` : "";
      ultimo = { ...d, status: "unknown" };
      rastro.push(`${et}: Status crudo ${JSON.stringify(d.statusCrudo ?? null)}${d.errorTangol ? ` · error ${d.errorTangol}` : ""}${otra}`);
    } catch (e) {
      error = e;
      rastro.push(`${et}: error ${(e as Error)?.message ?? String(e)}`);
    }
  }
  if (rastro.length) log(`[tangol] GetBookingDetails ${p.ref ?? "-"} / ${p.ox ?? "-"} sin estado claro: ${rastro.join(" | ")}`);
  if (ultimo) return ultimo;
  throw error ?? new Error("GetBookingDetails: sin folio ni confirmación para consultar");
}
