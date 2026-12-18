/**
 * REQ-11174 · Reserva de Extime por TourCMS tras la retención de la tarjeta (gancho `afterHeld` del webhook de Stripe,
 * mismo camino que Tangol, REQ-10565). Regla del PO (16-12-2026): aun con convenio, se retiene hasta que el proveedor
 * confirma; solo entonces se cobra. Orden que pide Palisis: Check availability → Start → Commit; la cancelación por API
 * vive en el cliente (`cancelBooking`). Dependencias por parámetro (DIP); `reserva-deps.ts` arma las reales.
 * Ante duda, ni se cobra ni se libera: la retención queda y el equipo revisa. Nunca neto ni comisión hacia el cliente.
 */
import type { TourcmsApi } from "./api";
import { pickComponent } from "./lib/booking-flow";
import { tarifasDeShowTour } from "./lib/compra";
import { entradaReservaExtime, type SolicitudExtime } from "./lib/reserva-input";
import { extimeTourIdParaTrip } from "./lib/catalogo";
import type { EntregaPases } from "@/booking/lib/pases";
import type { SettleInput, SettleResult } from "@/payments/settle";
import type { NeedsPoReason } from "@/payments/lib/settle";

export type ExtimeBookingStatus = "CONFIRMED" | "CONFIRM_FAILED" | "REJECTED" | "PENDING_REVIEW";

export interface ExtimeReservaDeps {
  enabled: boolean;
  /** Candado de publicación (REQ-11438): sin permiso de «cobrar», Extime no reserva sola. */
  permiteCobrar(): boolean;
  /** Solicitud de una ficha de Extime con pago retenido vigente; null si no lo es. */
  load(ref: string): Promise<{ solicitud: SolicitudExtime; requestId: string; paymentId: string } | null>;
  mapa: Record<string, number>;
  api: Pick<TourcmsApi, "showTour" | "checkAvailability" | "startBooking" | "commitBooking" | "deleteTemporaryBooking">;
  /** Inserta la marca única (OctoBooking, provider 'extime-tourcms'); false si ya existía (webhook repetido). */
  claim(c: { ref: string; requestId: string; paymentId: string; tourId: number; date: string }): Promise<boolean>;
  settle(input: SettleInput): Promise<SettleResult>;
  saveBooking(b: { ref: string; status: ExtimeBookingStatus; bookingId: string | null; pases: EntregaPases | null; voucherUrl: string | null }): Promise<unknown>;
  notifyTeam(m: { subject: string; text: string }): Promise<unknown>;
  /** Voucher con los pases, solo cuando Extime confirmó y se cobró. */
  notifyCustomer?(c: { ref: string; solicitud: SolicitudExtime; bookingId: string; voucherUrl: string; pases: EntregaPases; centavos: number }): Promise<unknown>;
}

export type ExtimeReservaResult =
  | { ok: true; result: "captured"; bookingId: string }
  | { ok: true; result: "needs_po"; bookingId: string; reasons: NeedsPoReason[] }
  | { ok: true; result: "released" }
  | { ok: false; code: "disabled" | "not_extime" | "manual" | "duplicate" | "review" | "release_failed" }
  | { ok: false; code: "confirm_failed"; bookingId: string };

const quiet = async (label: string, p: () => Promise<unknown>) => {
  try { await p(); } catch (e) { console.error(`[extime-reserva] ${label}:`, (e as Error).message); }
};

// REQ-11174
export async function reservarExtimeTrasRetencion(ref: string, d: ExtimeReservaDeps): Promise<ExtimeReservaResult> {
  if (!d.enabled) return { ok: false, code: "disabled" };
  const l = await d.load(ref);
  if (!l) return { ok: false, code: "not_extime" };
  const tell = (subject: string, text: string) => quiet(`aviso ${ref}`, () => d.notifyTeam({ subject: `Extime ${ref}: ${subject}`, text }));
  if (!d.permiteCobrar()) return { ok: false, code: "disabled" };

  const tourId = extimeTourIdParaTrip(l.solicitud.tripId, d.mapa);
  let entrada = null;
  try {
    if (tourId) entrada = entradaReservaExtime(l.solicitud, tarifasDeShowTour(await d.api.showTour(tourId)), d.mapa);
  } catch (e) {
    console.error(`[extime-reserva] Show Tour ${ref}:`, (e as Error).message);
  }
  if (!entrada) {
    await tell("reservar a mano", "La solicitud no se pudo pasar a las tarifas de TourCMS (producto sin ID TCMS, edades sin tarifa o Show Tour sin respuesta). La tarjeta sigue retenida; reserva en el portal de Extime o libera desde el gestor.");
    return { ok: false, code: "manual" };
  }
  if (!(await d.claim({ ref, requestId: l.requestId, paymentId: l.paymentId, tourId: entrada.tourId, date: entrada.date }))) return { ok: false, code: "duplicate" };
  const save = (status: ExtimeBookingStatus, bookingId: string | null, pases: EntregaPases | null = null, voucherUrl: string | null = null) =>
    quiet(`guardar ${ref}`, () => d.saveBooking({ ref, status, bookingId, pases, voucherUrl }));
  const review = async (why: string, bookingId: string | null = null) => {
    await save("PENDING_REVIEW", bookingId);
    await tell("revisar la reserva a mano", `${why}. La tarjeta sigue retenida: no se cobró ni se liberó. Revisa la reserva${bookingId ? ` ${bookingId}` : ""} en TourCMS antes de cobrar o liberar desde el gestor.`);
    return { ok: false, code: "review" } as const;
  };
  const release = async (why: string): Promise<ExtimeReservaResult> => {
    await save("REJECTED", null);
    const s = await d.settle({ ref, action: "release", reason: why });
    if (!s.ok) {
      await tell("no se pudo liberar la retención", `${why}. Stripe no liberó la retención (${s.code}); libérala desde el gestor.`);
      return { ok: false, code: "release_failed" };
    }
    await tell("sin lugar, retención liberada", `${why}. Al cliente no se le cobró.`);
    return { ok: true, result: "released" };
  };

  let comp;
  try {
    comp = pickComponent(await d.api.checkAvailability({ tourId: entrada.tourId, date: entrada.date, rates: entrada.rates }), entrada.startTime);
  } catch (e) {
    return review(`Check availability sin respuesta (${(e as Error).message})`);
  }
  if (!comp) return release(`Extime no tiene lugar el ${entrada.date}${entrada.startTime ? ` a las ${entrada.startTime}` : ""} para esas personas`);

  let start;
  try {
    start = await d.api.startBooking({
      totalCustomers: entrada.totalCustomers, agentRef: entrada.agentRef, components: [{ componentKey: comp.componentKey }],
      customers: [entrada.lead],
    });
  } catch (e) {
    return review(`Start new booking sin respuesta (${(e as Error).message})`);
  }
  if (start.kind === "unavailable") return release("Extime dejó de tener lugar al apartar");
  if (start.kind === "error") return review(`TourCMS no apartó: ${start.error}`);

  let commit;
  try {
    commit = await d.api.commitBooking(start.bookingId);
  } catch (e) {
    return review(`Commit sin respuesta (${(e as Error).message})`, start.bookingId);
  }
  if (commit.kind === "provisional") return review("TourCMS dejó la reserva provisional (estado 1), sin confirmar", commit.bookingId);
  if (commit.kind === "error") {
    await quiet(`borrar temporal ${start.bookingId}`, () => d.api.deleteTemporaryBooking(start.bookingId));
    return review(`TourCMS no confirmó: ${commit.error}`, start.bookingId);
  }

  const s = l.solicitud;
  const s2 = await d.settle({
    ref, action: "capture", silenciarCliente: !!d.notifyCustomer,
    confirmation: { date: entrada.date, adults: s.adults, children: s.children, infants: s.infants, amount: start.total, currency: start.currency },
  });
  if (s2.ok) {
    await save("CONFIRMED", commit.bookingId, commit.pases, commit.voucherUrl);
    if (d.notifyCustomer && !s2.duplicate) {
      await quiet(`voucher ${ref}`, () => d.notifyCustomer!({ ref, solicitud: s, bookingId: commit.bookingId, voucherUrl: commit.voucherUrl, pases: commit.pases, centavos: s2.centavos }));
    }
    return { ok: true, result: "captured", bookingId: commit.bookingId };
  }
  if (s2.code === "needs_po") {
    await save("CONFIRMED", commit.bookingId, commit.pases, commit.voucherUrl);
    await tell("reservada, el cobro espera el OK del PO", `Extime confirmó (${commit.bookingId}), pero el cobro no se hizo solo: ${s2.reasons.join(", ")}. La tarjeta sigue retenida.`);
    return { ok: true, result: "needs_po", bookingId: commit.bookingId, reasons: s2.reasons };
  }
  await save("CONFIRM_FAILED", commit.bookingId, commit.pases, commit.voucherUrl);
  await tell("reservada pero el cobro falló", `Extime confirmó (${commit.bookingId}) y la captura falló (${s2.code}). Revisa el cobro en el gestor.`);
  return { ok: false, code: "confirm_failed", bookingId: commit.bookingId };
}
