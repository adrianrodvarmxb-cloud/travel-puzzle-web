/**
 * Ola 8, PR 4b · Qué hacer con la retención según lo que responde Tangol (G3 = A, firmado el 14-11-2026).
 * Puro: sin red, sin base, sin Stripe. Confirmada → cobrar; rechazada → liberar; dudosa → consultar
 * `GetBookingDetails` (nunca un segundo `MakeBooking`); si la consulta no aclara → revisión del equipo.
 */
import type { BookingDetailsResult, MakeBookingResult } from "./booking";
import type { ProviderConfirmation } from "../../payments/lib/settle";

/** Lo que se le mandó a Tangol: fecha y personas de la solicitud. */
export interface SentBooking { date: string; adults: number; children: number; infants: number }

export type BookingDecision =
  | { action: "capture"; bookingConfirmation: string; confirmation: ProviderConfirmation }
  | { action: "release"; reason: string }
  | { action: "lookup" }
  | { action: "review"; reason: string };

const REVIEW_REASON = "Respuesta dudosa de Tangol y la consulta no aclaró el estado";

/** Sin monto o sin moneda la confirmación queda «ambigua»: REQ-3483 manda el cobro al OK del PO. */
function confirmation(date: string, adults: number, children: number, infants: number, amount: number | null, currency: string | null): ProviderConfirmation {
  const c: ProviderConfirmation = { date, adults, children, infants, amount: amount ?? 0, currency: (currency ?? "").trim().toUpperCase() };
  if (amount == null || !c.currency) c.ambiguous = true;
  return c;
}

// REQ-10565
export function decideAfterMake(r: MakeBookingResult | null, sent: SentBooking): BookingDecision {
  if (!r || r.outcome === "doubtful") return { action: "lookup" };
  if (r.outcome === "rejected") {
    const detail = [r.error?.code, r.error?.message].filter(Boolean).join(" ");
    return { action: "release", reason: `Tangol rechazó la reserva${detail ? `: ${detail}` : ""}` };
  }
  if (!r.bookingConfirmation) return { action: "lookup" };
  const date = r.tours.find((t) => t.tourDate)?.tourDate ?? sent.date;
  return {
    action: "capture",
    bookingConfirmation: r.bookingConfirmation,
    confirmation: confirmation(date, sent.adults, sent.children, sent.infants, r.totalRackAmount, r.currency),
  };
}

// REQ-10565
export function decideAfterDetails(d: BookingDetailsResult | null, sent: SentBooking): BookingDecision {
  if (!d) return { action: "review", reason: REVIEW_REASON };
  if (d.status === "canceled") return { action: "release", reason: "Tangol no tiene la reserva confirmada (cancelada)" };
  const conf = d.bookingConfirmation?.trim();
  if (d.status !== "confirmed" || !conf) return { action: "review", reason: REVIEW_REASON };
  return {
    action: "capture",
    bookingConfirmation: conf,
    confirmation: confirmation(d.travelDate ?? sent.date, d.adu ?? sent.adults, d.child ?? sent.children, d.inf ?? sent.infants, d.total, d.currency),
  };
}
