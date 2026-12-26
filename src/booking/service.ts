import { normalizePhone } from "./lib/phone";
import { checkAdultContact } from "./lib/adult-contact";
import { checkEvent } from "./lib/event-check";
import { paidTerms } from "./lib/paid-price";
import { buildBookingRecord, tourIdFromRef, type BookingRecord } from "./lib/booking-record";
import type { EventInfo } from "./lib/event-info";
import { GatewayError, type Booking, type Customer } from "./gateway-client";
import type { IzFTEventDetail } from "@/lib/api/schemas/FTEvent.Schema";

export type BookingRejectionCode =
  | "bookings_disabled"
  | "paid_not_available"
  | "children_not_allowed"
  | "invalid_phone"
  | "phone_required"
  | "no_availability"
  | "already_booked"
  | "provider_error"
  | "adult_required";

/** Error que se le puede mostrar al cliente (sin detalles internos). */
export class BookingRejected extends Error {
  constructor(readonly code: BookingRejectionCode, message: string) {
    super(message);
    this.name = "BookingRejected";
  }
}

export interface BookingRequest {
  eventId: number;
  adults: number;
  children: number;
  price: number;
  customer: Customer;
  /** Token del intento (lo crea el formulario) para no duplicar la reserva. */
  idempotencyKey?: string;
  /** REQ-083: el contacto declaró ser adulto (casilla). No se envía a FREETOUR. */
  contactIsAdult?: boolean;
}

interface Deps {
  gateway: { createBooking(p: BookingRequest): Promise<Booking> };
  /** Datos reales del evento en Freetour (disponibilidad y precios). */
  getEvent(eventId: number): Promise<IzFTEventDetail>;
  /** Interruptor BOOKINGS_ENABLED. */
  enabled: boolean;
  /** REQ-011/014: PAID_TOURS_ENABLED (piloto de tours de pago con checkout de Freetour). */
  paidEnabled?: boolean;
  /** ¿Ya hay una reserva activa de este correo en este horario? */
  hasActiveBooking?(eventId: number, email: string): Promise<boolean>;
  /** REQ-083: interruptor ADULT_CONTACT_CHECK_ENABLED. */
  adultContactRequired?: boolean;
}

export const MAX_PERSONAS = 20;

/** Reserva un free tour en Freetour a través de la pasarela. REQ-076: consulta el evento en vivo antes de reservar. */
export async function placeBooking(input: BookingRequest, { gateway, getEvent, enabled, paidEnabled = false, hasActiveBooking, adultContactRequired = false }: Deps): Promise<{ booking: Booking; price: number; fullPrice: number; isPaid: boolean }> {
  if (!enabled) throw new BookingRejected("bookings_disabled", "Las reservas en línea abren muy pronto.");

  // REQ-083: el contacto debe declararse adulto; la declaración se queda en Travel Puzzle (G2).
  const { contactIsAdult, ...req } = input;
  if (!checkAdultContact(contactIsAdult, adultContactRequired).ok) {
    throw new BookingRejected("adult_required", "La persona de contacto de la reserva debe ser mayor de edad.");
  }

  // REQ-12262: una reserva sin pago no puede llevarse todo el cupo.
  if (req.adults + req.children > MAX_PERSONAS) throw new BookingRejected("no_availability", `En línea se reservan hasta ${MAX_PERSONAS} personas; para un grupo más grande escríbenos.`);

  const phone = normalizePhone(req.customer.phone);
  if (phone === null) throw new BookingRejected("invalid_phone", "Revisa el teléfono (incluye la lada, por ejemplo +52 55 1234 5678).");

  // Si la revisión falla no se bloquea al cliente (la pasarela además evita el doble envío).
  const overlap = hasActiveBooking ? await hasActiveBooking(req.eventId, req.customer.email.trim().toLowerCase()).catch(() => false) : false;
  if (overlap) throw new BookingRejected("already_booked", "Ya tienes una reserva para este horario. Revisa tu correo.");

  // REQ-076: el precio y la disponibilidad salen del GET /events/{id} en vivo (Freetour), nunca de la caché ni del navegador.
  // REQ-11648: una caída de FREETOUR no es «sin lugares»: se pide reintentar, no elegir otro horario.
  const event = await getEvent(req.eventId).catch((e: unknown) => {
    if ((e as { status?: number })?.status === 404) return null; // el horario ya no existe
    console.error("[reservas] no se pudo leer el horario:", (e as Error)?.message);
    throw new BookingRejected("provider_error", "No pudimos consultar este horario. Inténtalo de nuevo en unos minutos.");
  });
  if (!event) throw new BookingRejected("no_availability", "Este horario ya no está disponible. Elige otro.");
  const check = checkEvent(event, { adults: req.adults, children: req.children, hasPhone: !!phone });
  if (!check.ok) {
    throw check.code === "phone_required"
      ? new BookingRejected("phone_required", "Para este tour el teléfono es obligatorio.")
      : new BookingRejected("no_availability", "Este horario ya no está disponible para ese número de personas. Elige otro.");
  }
  // REQ-930: precio del grupo conservador (REQ-810) + lo que se cobra hoy y la regla de niños (REQ-010).
  const terms = paidTerms(event, req.adults, req.children, check.price);
  if (!terms.ok) throw new BookingRejected("children_not_allowed", "Este tour con costo no admite niños en la reserva; regístralos como adultos o elige otro horario.");
  // REQ-014: tours de pago solo con el piloto encendido; el cobro lo hace el checkout de Freetour (REQ-011).
  if (terms.isPaid && !paidEnabled) throw new BookingRejected("paid_not_available", "El pago en línea estará disponible muy pronto.");

  // REQ-802 (G2): a FREETOUR solo va lo que pide la reserva (no hay DPA): email, nombre, apellido y el teléfono
  // solo si el evento lo exige. El teléfono que dio el cliente se queda en Travel Puzzle (recordBooking).
  const customer: Customer = {
    email: req.customer.email,
    firstName: req.customer.firstName,
    lastName: req.customer.lastName,
    ...(phone && event.isPhoneRequired ? { phone } : {}),
  };
  const payload: BookingRequest = {
    eventId: req.eventId, adults: req.adults, children: req.children, price: terms.payNow, customer,
    ...(req.idempotencyKey ? { idempotencyKey: req.idempotencyKey } : {}),
  };

  try {
    const booking = await gateway.createBooking(payload);
    return { booking, price: terms.payNow, fullPrice: terms.fullPrice, isPaid: terms.isPaid };
  } catch (error) {
    if (error instanceof GatewayError && error.status === 404) {
      throw new BookingRejected("no_availability", "Este horario ya no está disponible. Elige otro.");
    }
    console.error("[reservas] la pasarela rechazó la reserva:", error instanceof GatewayError ? `${error.status} ${error.errorCode}` : (error as Error).message);
    throw new BookingRejected("provider_error", "No pudimos confirmar tu reserva en este momento. Intenta de nuevo en unos minutos.");
  }
}

/**
 * Guarda la reserva ya confirmada por Freetour. Nunca lanza: si algo falla, el
 * cliente igual recibe su número de reserva y el error queda en el registro.
 */
export async function recordBooking(
  input: { booking: Booking; request: BookingRequest; price: number },
  deps: {
    getEventInfo(tourId: number, eventId: number): Promise<EventInfo | null>;
    save(record: BookingRecord): Promise<void>;
    newToken(): string;
    now: Date;
    /** REQ-11535: espera entre reintentos (inyectable en pruebas). */
    sleep?: (ms: number) => Promise<void>;
  }
): Promise<BookingRecord | null> {
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  try {
    const tourId = tourIdFromRef(input.booking.refNumber);
    const event = tourId ? await deps.getEventInfo(tourId, input.booking.eventId ?? input.request.eventId).catch(() => null) : null;
    const record = buildBookingRecord({ ...input, event, token: deps.newToken(), now: deps.now });
    // REQ-11535: D1 saturada falla de forma pasajera; 3 intentos (0, 0.3 y 0.9 s) antes de rendirse.
    for (const espera of [0, 300, 900]) {
      if (espera) await sleep(espera);
      try {
        await deps.save(record);
        return record;
      } catch (e) {
        if (espera === 900) throw e;
        console.warn(`[reservas] reintento de guardado ${input.booking.refNumber}:`, (e as Error).message);
      }
    }
    return null;
  } catch (error) {
    console.error(`[reservas] no se guardó la reserva ${input.booking.refNumber}:`, (error as Error).message);
    return null;
  }
}

/**
 * REQ-11535 (dishonest-code HIGH-001): FREETOUR ya apartó el lugar pero no quedó registro en D1. Como los referentes
 * (transacción de compensación): se anula en FREETOUR para que el cliente pueda reintentar sin duplicar, y se avisa al
 * PO con el número. El cliente nunca ve «confirmada» sin registro, correo ni pago.
 */
export async function compensateUnrecorded(
  input: { booking: Booking; request: Pick<BookingRequest, "adults" | "children" | "eventId">; motivo?: string },
  deps: { cancel(ref: { refNumber: string; eventId: number; adults: number; children: number }): Promise<unknown>; avisar(asunto: string, texto: string): Promise<unknown> }
): Promise<"cancelled" | "cancel_failed"> {
  const { refNumber } = input.booking;
  const ref = { refNumber, eventId: input.booking.eventId ?? input.request.eventId, adults: input.request.adults, children: input.request.children };
  const r = await deps.cancel(ref).then(() => "cancelled" as const, (e: unknown) => {
    console.error(`[reservas] no se pudo anular ${refNumber}:`, (e as Error)?.message);
    return "cancel_failed" as const;
  });
  const motivo = input.motivo ?? "no se pudo guardar en la base"; // REQ-11543: también sin enlace de pago
  const texto = r === "cancelled"
    ? `La reserva ${refNumber} de free tour se hizo pero ${motivo}; quedó anulada con el proveedor y al cliente se le pidió reintentar. No hubo cobro.`
    : `La reserva ${refNumber} de free tour se hizo pero ${motivo} y NO se pudo anular: revísala con el proveedor y contacta al cliente (${ref.adults} adultos, ${ref.children} niños, evento ${ref.eventId}).`;
  await deps.avisar(input.motivo ? `Reserva ${refNumber}: ${motivo}` : `Reserva ${refNumber} sin registro en la base`, texto).catch((e: unknown) => console.error("[reservas] no se pudo avisar al PO:", (e as Error)?.message));
  return r;
}
