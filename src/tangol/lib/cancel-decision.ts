/**
 * Ola 8, PR 5a · Cancelación de una reserva de Tangol (REQ-10562; G5 = B, firmado el 14-11-2026: `CancelBooking`
 * automático y el reembolso lo dispara el equipo en un clic, total menos la penalidad). Puro: sin red ni base.
 *
 * Plazo: `HoursCancelation` de la opción. Mientras Hernán no conteste la pregunta 3 (desde qué hora se cuenta), se
 * cuenta de forma conservadora desde las 00:00 UTC del día del tour: en los destinos de América (UTC−3 a UTC−6) eso
 * siempre cae antes de la medianoche y de la hora de salida locales, así que nunca se cancela en automático fuera del
 * plazo real. Sin dato de plazo → solo con asesor.
 */
import type { BookingDetailsResult, CancelBookingResult } from "./booking";

const HOUR_MS = 3600 * 1000;

export interface CancelWindowInput {
  status: string;
  bookingConfirmation: string | null;
  /** YYYY-MM-DD del tour. */
  tourDate: string;
  hoursCancelation: number | null;
}

export type AdvisorReason = "not_confirmed" | "no_date" | "no_window" | "out_of_window";
export type CancelWindow = { action: "cancel"; deadline: string } | { action: "advisor"; reason: AdvisorReason };

function dayStartUtc(date: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  if (!m) return NaN;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = Date.UTC(y, mo - 1, d);
  const back = new Date(t);
  return back.getUTCFullYear() === y && back.getUTCMonth() === mo - 1 && back.getUTCDate() === d ? t : NaN;
}

// REQ-10562
export function tangolCancelWindow(b: CancelWindowInput, now: Date): CancelWindow {
  if (b.status !== "CONFIRMED" || !b.bookingConfirmation) return { action: "advisor", reason: "not_confirmed" };
  const start = dayStartUtc(b.tourDate);
  if (!Number.isFinite(start)) return { action: "advisor", reason: "no_date" };
  const h = b.hoursCancelation;
  if (h == null || !Number.isFinite(h) || h < 0) return { action: "advisor", reason: "no_window" };
  const deadline = start - h * HOUR_MS;
  if (now.getTime() >= deadline) return { action: "advisor", reason: "out_of_window" };
  return { action: "cancel", deadline: new Date(deadline).toISOString() };
}

export type CancelDecision =
  | { action: "canceled"; totalCancelAmount: number | null; currency: string | null }
  | { action: "rejected"; reason: string }
  | { action: "lookup" }
  | { action: "review"; reason: string };

// REQ-10562
export function decideAfterCancel(r: CancelBookingResult | null): CancelDecision {
  if (!r || r.outcome === "doubtful") return { action: "lookup" };
  if (r.outcome === "rejected") {
    const detail = [r.error?.code, r.error?.message].filter(Boolean).join(" ");
    return { action: "rejected", reason: `Tangol rechazó la cancelación${detail ? `: ${detail}` : ""}` };
  }
  return { action: "canceled", totalCancelAmount: r.totalCancelAmount, currency: r.currency };
}

// REQ-10562
export function decideAfterCancelDetails(d: BookingDetailsResult | null): CancelDecision {
  if (d?.status === "canceled") return { action: "canceled", totalCancelAmount: null, currency: null };
  if (d?.status === "confirmed") return { action: "rejected", reason: "Tangol sigue mostrando la reserva como confirmada tras pedir la cancelación" };
  return { action: "review", reason: "Respuesta dudosa de Tangol al cancelar y la consulta no aclaró el estado" };
}
