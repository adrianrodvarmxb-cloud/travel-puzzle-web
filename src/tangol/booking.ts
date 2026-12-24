/**
 * Ola 8, PR 4b · Orquestador de la reserva de Tangol tras la retención (REQ-10565, G3 = A).
 * Dependencias por parámetro (DIP): pasarela de Tangol, cobro (`settleHold`, REQ-3483), base y aviso al equipo.
 * Todavía no lo llama nadie: el webhook de Stripe lo conecta en REQ-10566, con su bandera.
 * Reglas: un solo `MakeBooking` por solicitud (`claim`); ante duda, `GetBookingDetails` antes de decidir;
 * si nada aclara, ni se cobra ni se libera: la retención queda y el equipo revisa. Nunca neto ni comisión (REQ-1543).
 */
import { decideAfterDetails, decideAfterMake, type BookingDecision, type SentBooking } from "./lib/booking-decision";
import type { BookingDetailsResult, MakeBookingInput, MakeBookingResult } from "./lib/booking";
import type { SettleInput, SettleResult } from "../payments/settle";
import type { NeedsPoReason } from "../payments/lib/settle";

export type TangolBookingStatus = "CONFIRMED" | "CONFIRM_FAILED" | "REJECTED" | "PENDING_REVIEW";

export interface ReserveDeps {
  enabled: boolean;
  /** Datos de la reserva de una solicitud de Tangol con retención vigente; null si no es de Tangol. */
  loadInput(ref: string): Promise<MakeBookingInput | null>;
  /** Marca la solicitud como «reservando» una sola vez; false si ya se intentó (webhook repetido). */
  claim(ref: string): Promise<boolean>;
  makeBooking(input: MakeBookingInput): Promise<MakeBookingResult>;
  getBookingDetails(p: { bookingReference: string }): Promise<BookingDetailsResult>;
  /** `settleHold` con sus dependencias reales (REQ-3483). */
  settle(input: SettleInput): Promise<SettleResult>;
  /** Guarda la reserva (G11 = A: `OctoBooking` con provider='tangol', `supplierReference` = BookingConfirmation). */
  saveBooking(b: { ref: string; status: TangolBookingStatus; bookingConfirmation: string | null; modoTest: boolean | null }): Promise<unknown>;
  notifyTeam(m: { subject: string; text: string }): Promise<unknown>;
  /**
   * REQ-11325: voucher al cliente, solo cuando Tangol confirmó Y se cobró (`captured`). Con `needs_po` no se manda:
   * el cobro espera al PO (pendiente: dispararlo al cobrar desde /admin/solicitudes). Opcional: sin él, nada cambia.
   */
  notifyCustomer?(c: CapturedBooking): Promise<unknown>;
}

/** REQ-11325: lo que el voucher necesita del orquestador; el resto (solicitud, tarifa, marca) lo pone quien cablea. */
export interface CapturedBooking {
  ref: string;
  bookingConfirmation: string;
  /** Lo cobrado en centavos de MXN (el mismo monto del pago). */
  centavos: number;
  /** REQ-11458: monto en la moneda del proveedor, para «Equivale a …» en el voucher. */
  original?: { amount: number; currency: string } | null;
  input: MakeBookingInput;
  made: MakeBookingResult | null;
}

export type ReserveResult =
  | { ok: true; result: "captured"; bookingConfirmation: string }
  | { ok: true; result: "needs_po"; bookingConfirmation: string; reasons: NeedsPoReason[] }
  | { ok: true; result: "released" }
  | { ok: false; code: "disabled" | "not_tangol" | "duplicate" | "review" | "release_failed" }
  | { ok: false; code: "confirm_failed"; bookingConfirmation: string };

const quiet = async (label: string, p: () => Promise<unknown>) => {
  try { await p(); } catch (e) { console.error(`[tangol-reserva] ${label}:`, (e as Error).message); }
};

function sentOf(i: MakeBookingInput): SentBooking {
  const n = (b: string) => i.travellers.filter((t) => t.ageBand === b).length;
  return { date: i.tour.date, adults: n("ADU"), children: n("CHD"), infants: n("INF") };
}

// REQ-10565
export async function reserveAfterHold(ref: string, d: ReserveDeps): Promise<ReserveResult> {
  if (!d.enabled) return { ok: false, code: "disabled" };
  const input = await d.loadInput(ref);
  if (!input) return { ok: false, code: "not_tangol" };
  if (!(await d.claim(ref))) return { ok: false, code: "duplicate" };

  const sent = sentOf(input);
  let made: MakeBookingResult | null = null;
  try { made = await d.makeBooking(input); } catch (e) { console.error(`[tangol-reserva] MakeBooking ${ref}:`, (e as Error).message); }
  // REQ-11312: una reserva pedida real (modoTest:false) que Tangol responde con ModoTest=true no se cobra: la pasarela aún no tiene TANGOL_BOOKING_LIVE.
  let decision: BookingDecision = made?.modoTest === true && input.modoTest === false
    ? { action: "review", reason: "Tangol respondió en ModoTest a una reserva real: la pasarela no tiene TANGOL_BOOKING_LIVE=true, la reserva no es válida" }
    : decideAfterMake(made, sent);
  if (decision.action === "lookup") {
    let details: BookingDetailsResult | null = null;
    try { details = await d.getBookingDetails({ bookingReference: input.bookingReference }); } catch (e) { console.error(`[tangol-reserva] GetBookingDetails ${ref}:`, (e as Error).message); }
    decision = decideAfterDetails(details, sent);
  }
  const modoTest = made?.modoTest ?? null;
  const save = (status: TangolBookingStatus, conf: string | null) => quiet(`guardar ${ref}`, () => d.saveBooking({ ref, status, bookingConfirmation: conf, modoTest }));
  const tell = (subject: string, text: string) => quiet(`aviso ${ref}`, () => d.notifyTeam({ subject: `Tangol ${ref}: ${subject}`, text }));

  if (decision.action === "review" || decision.action === "lookup") {
    const reason = decision.action === "review" ? decision.reason : "Sin respuesta clara de Tangol";
    await save("PENDING_REVIEW", null);
    await tell("revisar la reserva a mano", `${reason}. La tarjeta sigue retenida: no se cobró ni se liberó. Consulta la reserva ${input.bookingReference} con Tangol antes de cobrar o liberar desde el gestor.`);
    return { ok: false, code: "review" };
  }

  if (decision.action === "release") {
    await save("REJECTED", null);
    const s = await d.settle({ ref, action: "release", reason: decision.reason });
    if (!s.ok) {
      await tell("no se pudo liberar la retención", `${decision.reason}. Stripe no liberó la retención (${s.code}); libérala desde el gestor.`);
      return { ok: false, code: "release_failed" };
    }
    await tell("reserva rechazada, retención liberada", `${decision.reason}. Al cliente no se le cobró.`);
    return { ok: true, result: "released" };
  }

  const conf = decision.bookingConfirmation;
  // REQ-11336: con voucher cableado, el voucher es el único correo al cliente (sin «Recibimos tu pago… tu asesor»).
  const s = await d.settle({ ref, action: "capture", confirmation: decision.confirmation, silenciarCliente: !!d.notifyCustomer });
  if (s.ok) {
    await save("CONFIRMED", conf);
    // REQ-11325: voucher al cliente solo cuando se cobró; si el correo falla, la reserva y el cobro no cambian.
    if (d.notifyCustomer && !s.duplicate) {
      try { await d.notifyCustomer({ ref, bookingConfirmation: conf, centavos: s.centavos, ...(s.original ? { original: s.original } : {}) /* REQ-11458 */, input, made }); }
      catch (e) {
        console.error(`[tangol-reserva] voucher ${ref}:`, (e as Error).message);
        // REQ-11641: cobrado y confirmado sin voucher: alguien tiene que reenviarlo.
        await tell("cobrada y confirmada, el voucher NO salió", `Tangol confirmó (${conf}) y se cobró, pero el voucher al cliente no salió. Reenvíaselo.`);
      }
    }
    return { ok: true, result: "captured", bookingConfirmation: conf };
  }
  if (s.code === "needs_po") {
    await save("CONFIRMED", conf);
    await tell("reservada, el cobro espera el OK del PO", `Tangol confirmó (${conf}), pero el cobro no se hizo solo: ${s.reasons.join(", ")}. La tarjeta sigue retenida.`);
    return { ok: true, result: "needs_po", bookingConfirmation: conf, reasons: s.reasons };
  }
  await save("CONFIRM_FAILED", conf);
  await tell("reservada pero el cobro falló", `Tangol confirmó (${conf}) y la captura falló (${s.code}). Revisa el cobro en el gestor.`);
  return { ok: false, code: "confirm_failed", bookingConfirmation: conf };
}
