/**
 * REQ-10966 · Hotel Booking API de Hotelbeds (APItude), lógica pura del flujo de certificación:
 * disponibilidad (/hotels) → checkrates si la tarifa es RECHECK → reserva (/bookings) → cancelación
 * (DELETE /bookings/{ref}, primero SIMULATION y luego CANCELLATION). Las respuestas se validan con Zod;
 * lo que no cuadra devuelve null o error, nunca lanza al leer.
 */
import { z } from "zod";

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export interface DisponibilidadInput {
  checkIn: string;
  checkOut: string;
  adultos: number;
  destino: string;
}

// REQ-10966
export function pedidoDisponibilidad(i: DisponibilidadInput) {
  if (!ISO.test(i.checkIn) || !ISO.test(i.checkOut) || i.checkOut <= i.checkIn) throw new Error("Fechas inválidas");
  if (!Number.isInteger(i.adultos) || i.adultos < 1 || i.adultos > 30) throw new Error("Adultos inválidos");
  if (!/^[A-Z0-9]{2,5}$/.test(i.destino)) throw new Error("Destino inválido");
  return {
    stay: { checkIn: i.checkIn, checkOut: i.checkOut },
    occupancies: [{ rooms: 1, adults: i.adultos, children: 0 }],
    destination: { code: i.destino },
  };
}

const num = z.union([z.string(), z.number()]).transform(Number);
const tarifaSchema = z.object({
  rateKey: z.string().min(1),
  rateType: z.string(),
  net: num.optional(),
  cancellationPolicies: z.array(z.object({ amount: num, from: z.string() })).default([]),
});
const disponibilidadSchema = z.object({
  hotels: z.object({
    hotels: z.array(
      z.object({
        code: z.number(),
        currency: z.string().optional(),
        rooms: z.array(z.object({ rates: z.array(tarifaSchema) })).default([]),
      }),
    ),
  }),
});

export interface Tarifa {
  hotelCode: number;
  rateKey: string;
  /** true = la tarifa pide /checkrates antes de reservar (rateType RECHECK). */
  recheck: boolean;
  currency: string | null;
  cancelacion: { amount: number; from: string }[];
}

/** Primera tarifa de cada hotel, hasta `max` hoteles (para reintentar con otro si uno falla). */
// REQ-10966
export function tarifasPorHotel(resp: unknown, max = 3): Tarifa[] {
  const p = disponibilidadSchema.safeParse(resp);
  if (!p.success) return [];
  return p.data.hotels.hotels
    .flatMap((h) => {
      const r = h.rooms[0]?.rates[0];
      return r ? [{ hotelCode: h.code, rateKey: r.rateKey, recheck: r.rateType === "RECHECK", currency: h.currency ?? null, cancelacion: r.cancellationPolicies }] : [];
    })
    .slice(0, max);
}

// REQ-10966
export function primeraTarifa(resp: unknown): Tarifa | null {
  return tarifasPorHotel(resp, 1)[0] ?? null;
}

/** Respuesta de /checkrates: la tarifa vigente viene en hotel.rooms[].rates[]. */
// REQ-10966
export function tarifaRevisada(resp: unknown): string | null {
  const p = z.object({ hotel: z.object({ rooms: z.array(z.object({ rates: z.array(tarifaSchema) })) }) }).safeParse(resp);
  return p.success ? (p.data.hotel.rooms[0]?.rates[0]?.rateKey ?? null) : null;
}

export interface Persona {
  name: string;
  surname: string;
}

// REQ-10966
export function pedidoReserva(i: { rateKey: string; titular: Persona; pasajeros: Persona[]; clientReference: string; remark?: string }) {
  if (!i.pasajeros.length) throw new Error("Sin pasajeros");
  if (!/^[A-Za-z0-9-]{1,20}$/.test(i.clientReference)) throw new Error("clientReference: máximo 20 letras, números o guiones");
  return {
    holder: { name: i.titular.name, surname: i.titular.surname },
    rooms: [{ rateKey: i.rateKey, paxes: i.pasajeros.map((p) => ({ roomId: 1, type: "AD" as const, name: p.name, surname: p.surname })) }],
    clientReference: i.clientReference,
    ...(i.remark ? { remark: i.remark } : {}),
  };
}

const reservaSchema = z.object({
  booking: z.object({ reference: z.string(), status: z.string(), totalNet: num.optional(), currency: z.string().optional() }),
});
const errorSchema = z.object({ error: z.object({ code: z.string() }) });

export type ResultadoReserva = { kind: "confirmed"; reference: string; total: number | null; currency: string | null } | { kind: "error"; code: string };

// REQ-10966
export function resultadoReserva(resp: unknown): ResultadoReserva {
  const p = reservaSchema.safeParse(resp);
  if (p.success && p.data.booking.status === "CONFIRMED")
    return { kind: "confirmed", reference: p.data.booking.reference, total: p.data.booking.totalNet ?? null, currency: p.data.booking.currency ?? null };
  const e = errorSchema.safeParse(resp);
  return { kind: "error", code: e.success ? e.data.error.code : p.success ? `status_${p.data.booking.status}` : "respuesta_invalida" };
}

export type ResultadoCancelacion =
  | { kind: "cancelled" | "simulated"; reference: string; cargo: number | null; currency: string | null }
  | { kind: "error"; code: string };

// REQ-10966
// shortcut: «simulated» = cualquier estado distinto de CANCELLED y el cargo = totalNet; confirmar con la primera respuesta real de SIMULATION.
export function resultadoCancelacion(resp: unknown): ResultadoCancelacion {
  const p = reservaSchema.safeParse(resp);
  if (!p.success) {
    const e = errorSchema.safeParse(resp);
    return { kind: "error", code: e.success ? e.data.error.code : "respuesta_invalida" };
  }
  const b = p.data.booking;
  return { kind: b.status === "CANCELLED" ? "cancelled" : "simulated", reference: b.reference, cargo: b.totalNet ?? null, currency: b.currency ?? null };
}
