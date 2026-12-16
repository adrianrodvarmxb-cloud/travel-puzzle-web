/**
 * Ola 8, PR 5a · Orquestador de la cancelación de una reserva de Tangol (REQ-10562; G5 = B).
 * Dependencias por parámetro (DIP): reserva guardada, apartado único, pasarela de Tangol, base y aviso al equipo.
 * REQ-11343: lo llama el gestor (`/api/admin/solicitudes/[id]/tangol-cancelar`, solo ADMIN) con `TANGOL_RESERVA_AUTO_ENABLED`.
 * Reglas: fuera de plazo o sin plazo no se llama a Tangol (asesor); un solo `CancelBooking` por reserva (`claimCancel`);
 * ante duda, `GetBookingDetails`. El reembolso no se hace aquí: el equipo lo dispara en un clic (total menos penalidad).
 * Nunca neto ni comisión en el aviso (REQ-1543).
 */
import { decideAfterCancel, decideAfterCancelDetails, tangolCancelWindow, type AdvisorReason, type CancelDecision } from "./lib/cancel-decision";
import type { BookingDetailsResult, CancelBookingResult } from "./lib/booking";
import { consultarEstadoTangol } from "./consulta-estado";

export interface TangolBookingToCancel {
  bookingReference: string;
  bookingConfirmation: string | null;
  currency: string;
  tourDate: string;
  hoursCancelation: number | null;
  status: string;
  modoTest: boolean | null;
}

export interface CancelDeps {
  enabled: boolean;
  now(): Date;
  loadBooking(ref: string): Promise<TangolBookingToCancel | null>;
  /** Marca «cancelando» una sola vez; false si ya se pidió (doble clic o reintento). */
  claimCancel(ref: string): Promise<boolean>;
  cancelBooking(p: { bookingReference: string; bookingConfirmation: string; currency: string; modoTest: boolean }): Promise<CancelBookingResult>;
  /** REQ-11343: con el número de Tangol (OX…), porque por nuestra referencia Tangol responde «unknown» en reservas reales. */
  getBookingDetails(p: { bookingReference?: string; bookingConfirmation?: string }): Promise<BookingDetailsResult>;
  markCanceled(p: { ref: string; totalCancelAmount: number | null; currency: string | null }): Promise<unknown>;
  notifyTeam(m: { subject: string; text: string }): Promise<unknown>;
  /** REQ-11343: si Tangol rechaza, la reserva vuelve a «Confirmada» para poder reintentar. */
  releaseClaim?(ref: string): Promise<unknown>;
  /** REQ-11343: correo al cliente cuando Tangol confirma la cancelación. */
  notifyCustomer?(p: { ref: string; bookingConfirmation: string }): Promise<unknown>;
}

export type CancelResult =
  | { ok: true; result: "canceled" }
  | { ok: false; code: "disabled" | "not_found" | "duplicate" | "rejected" | "review" }
  | { ok: false; code: "advisor"; reason: AdvisorReason };

const quiet = async (label: string, p: () => Promise<unknown>) => {
  try { await p(); } catch (e) { console.error(`[tangol-cancelar] ${label}:`, (e as Error).message); }
};

// REQ-10562
export async function cancelTangolBooking(ref: string, d: CancelDeps): Promise<CancelResult> {
  if (!d.enabled) return { ok: false, code: "disabled" };
  const b = await d.loadBooking(ref);
  if (!b) return { ok: false, code: "not_found" };
  const w = tangolCancelWindow(b, d.now());
  if (w.action === "advisor") return { ok: false, code: "advisor", reason: w.reason };
  if (!(await d.claimCancel(ref))) return { ok: false, code: "duplicate" };

  const conf = b.bookingConfirmation as string; // CONFIRMED con confirmación: lo garantiza la ventana.
  let res: CancelBookingResult | null = null;
  try {
    res = await d.cancelBooking({ bookingReference: b.bookingReference, bookingConfirmation: conf, currency: b.currency, modoTest: b.modoTest !== false });
  } catch (e) { console.error(`[tangol-cancelar] CancelBooking ${ref}:`, (e as Error).message); }
  let decision: CancelDecision = decideAfterCancel(res);
  if (decision.action === "lookup") {
    let det: BookingDetailsResult | null = null;
    // REQ-11343, REQ-11453: con el número de Tangol SOLO primero; luego con ambos y al final con el folio.
    try { det = await consultarEstadoTangol((q) => d.getBookingDetails(q), { ref: b.bookingReference, ox: conf }); } catch (e) { console.error(`[tangol-cancelar] GetBookingDetails ${ref}:`, (e as Error).message); }
    decision = decideAfterCancelDetails(det);
  }
  const tell = (subject: string, text: string) => quiet(`aviso ${ref}`, () => d.notifyTeam({ subject: `Tangol ${ref}: ${subject}`, text }));

  if (decision.action === "canceled") {
    const { totalCancelAmount, currency } = decision;
    await quiet(`guardar ${ref}`, () => d.markCanceled({ ref, totalCancelAmount, currency }));
    const amount = totalCancelAmount != null && currency ? `${totalCancelAmount} ${currency}` : "sin monto en la respuesta; confírmalo con Tangol";
    if (d.notifyCustomer) await quiet(`cliente ${ref}`, () => d.notifyCustomer!({ ref, bookingConfirmation: conf })); // REQ-11343
    await tell("cancelada, falta el reembolso", `Tangol canceló la reserva ${conf}. Monto de cancelación que informó Tangol: ${amount}. Dispara el reembolso desde el gestor (total menos la penalidad).`);
    return { ok: true, result: "canceled" };
  }
  if (decision.action === "rejected") {
    if (d.releaseClaim) await quiet(`regresar ${ref}`, () => d.releaseClaim!(ref)); // REQ-11343
    await tell("Tangol no canceló", `${decision.reason}. La reserva ${conf} sigue vigente y no se reembolsó nada; atiéndelo con el cliente.`);
    return { ok: false, code: "rejected" };
  }
  await tell("revisar la cancelación a mano", `${decision.action === "review" ? decision.reason : "Sin respuesta clara"}. Consulta la reserva ${b.bookingReference} con Tangol antes de reembolsar.`);
  return { ok: false, code: "review" };
}
