/**
 * REQ-11698 · Activities API de Hotelbeds (activity-api 3.0), lógica pura del flujo de certificación:
 * disponibilidad (/activities/availability) → detalle (/activities/details, da la tarifa vigente de 30 min, sesiones y
 * preguntas) → reserva (PUT /bookings) → detalle de la reserva → cancelación (DELETE, primero SIMULATION y luego
 * CANCELLATION). Las respuestas se validan con Zod; lo que no cuadra devuelve null o error, nunca lanza al leer.
 */
import { z } from "zod";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const LANG = "en";

function validarEdades(edades: number[]) {
  if (!edades.length || edades.length > 30 || edades.some((e) => !Number.isInteger(e) || e < 0 || e > 120)) throw new Error("Edades inválidas");
}

// REQ-11698
export function pedidoDisponibilidadActividades(i: { destino: string; desde: string; hasta: string; edades: number[] }) {
  if (!ISO.test(i.desde) || !ISO.test(i.hasta) || i.hasta < i.desde) throw new Error("Fechas inválidas");
  if (!/^[A-Z0-9]{2,5}$/.test(i.destino)) throw new Error("Destino inválido");
  validarEdades(i.edades);
  return {
    filters: [{ searchFilterItems: [{ type: "destination", value: i.destino }] }],
    from: i.desde, to: i.hasta, paxes: i.edades.map((age) => ({ age })), language: LANG,
    pagination: { itemsPerPage: 100, page: 1 }, order: "DEFAULT",
  };
}

const rateDetail = z.object({
  rateKey: z.string().min(1),
  sessions: z.array(z.object({ code: z.string() })).default([]),
  operationDates: z.array(z.object({ from: z.string() })).default([]),
});
const modalidad = z.object({
  code: z.string(),
  questions: z.array(z.object({ code: z.string() })).default([]),
  rates: z.array(z.object({ rateDetails: z.array(rateDetail).default([]) })).default([]),
});
const actividad = z.object({ code: z.string(), modalities: z.array(modalidad).default([]) });

/** Códigos de las actividades que traen al menos una tarifa (para pedir su detalle). */
// REQ-11698
export function actividadesConTarifa(resp: unknown): string[] {
  const p = z.object({ activities: z.array(actividad) }).safeParse(resp);
  if (!p.success) return [];
  return p.data.activities.filter((a) => a.modalities.some((m) => m.rates.some((r) => r.rateDetails.length))).map((a) => a.code);
}

// REQ-11698
export function pedidoDetalleActividad(i: { code: string; desde: string; hasta: string; edades: number[] }) {
  if (!ISO.test(i.desde) || !ISO.test(i.hasta) || i.hasta < i.desde) throw new Error("Fechas inválidas");
  validarEdades(i.edades);
  return { code: i.code, from: i.desde, to: i.hasta, language: LANG, paxes: i.edades.map((age) => ({ age })) };
}

export interface TarifaActividad {
  code: string;
  modalidad: string;
  rateKey: string;
  fecha: string;
  /** Sesión de la tarifa (mañana, tarde…): se manda en la reserva solo si la tarifa tiene sesiones. */
  sesion: string | null;
  /** Códigos de las preguntas que la reserva tiene que contestar (hotel, punto de recogida…). */
  preguntas: string[];
}

/** Primera tarifa reservable del detalle (la rateKey vale 30 min y una sola vez). */
// REQ-11698
export function tarifaDeDetalle(resp: unknown): TarifaActividad | null {
  const p = z.object({ activity: actividad }).safeParse(resp);
  if (!p.success) return null;
  for (const m of p.data.activity.modalities)
    for (const r of m.rates)
      for (const d of r.rateDetails) {
        const fecha = d.operationDates[0]?.from;
        if (fecha) return { code: p.data.activity.code, modalidad: m.code, rateKey: d.rateKey, fecha, sesion: d.sessions[0]?.code ?? null, preguntas: m.questions.map((q) => q.code) };
      }
  return null;
}

/** Titular de prueba: el ambiente de prueba no reserva ni cobra; nunca datos de una persona real. */
const TITULAR_PRUEBA = {
  name: "Prueba", surname: "Travelpuzzle", title: "Mr", email: "reservas-prueba@example.com",
  address: "Prueba", zipCode: "06600", mailing: false, country: "MX", telephones: ["+525500000000"],
};
const ADULTO = 18; // shortcut: corte de edad fijo; cada actividad trae su rango (amountsFrom) y se respeta cuando haya ficha en el sitio.

// REQ-11698
export function pedidoReservaActividad(i: { tarifa: TarifaActividad; edades: number[]; clientReference: string; respuestas: Record<string, string> }) {
  validarEdades(i.edades);
  if (!/^[A-Za-z0-9 -]{1,20}$/.test(i.clientReference)) throw new Error("clientReference: máximo 20 letras, números, espacios o guiones");
  const faltan = i.tarifa.preguntas.filter((q) => !i.respuestas[q]?.trim());
  if (faltan.length) throw new Error(`Faltan respuestas: ${faltan.join(", ")}`);
  // Hotelbeds pide los adultos antes que los niños, con las mismas edades que el detalle.
  const paxes = [...i.edades].sort((a, b) => Number(b >= ADULTO) - Number(a >= ADULTO) || b - a)
    .map((age) => ({ age, name: "Prueba", surname: "Travelpuzzle", type: age >= ADULTO ? ("ADULT" as const) : ("CHILD" as const) }));
  return {
    language: LANG,
    clientReference: i.clientReference,
    holder: TITULAR_PRUEBA,
    activities: [{
      rateKey: i.tarifa.rateKey, from: i.tarifa.fecha, to: i.tarifa.fecha, paxes,
      answers: i.tarifa.preguntas.map((code) => ({ question: { code }, answer: i.respuestas[code] })),
      ...(i.tarifa.sesion ? { session: i.tarifa.sesion } : {}),
    }],
  };
}

const num = z.union([z.string(), z.number()]).transform(Number);
const reservaSchema = z.object({
  booking: z.object({
    reference: z.string(),
    status: z.string(),
    total: num.optional(),
    /** Lo que costaría (simulación) o costó cancelar; respuesta real del 20-12-2026. */
    cancelValuationAmount: num.optional(),
    currency: z.string().optional(),
    activities: z.array(z.object({ vouchers: z.array(z.unknown()).nullable().optional() })).default([]),
  }),
});
const errorSchema = z.object({ error: z.object({ code: z.string() }) });

export type ResultadoReservaActividad = { kind: "confirmed"; reference: string; valeDelProveedor: boolean } | { kind: "error"; code: string };

/** `valeDelProveedor`: si Hotelbeds manda su PDF, ese es el vale del cliente y no se arma uno propio (certificación, prueba 3). */
// REQ-11698
export function resultadoReservaActividad(resp: unknown): ResultadoReservaActividad {
  const p = reservaSchema.safeParse(resp);
  if (p.success && p.data.booking.status === "CONFIRMED")
    return { kind: "confirmed", reference: p.data.booking.reference, valeDelProveedor: p.data.booking.activities.some((a) => (a.vouchers?.length ?? 0) > 0) };
  const e = errorSchema.safeParse(resp);
  return { kind: "error", code: e.success ? e.data.error.code : p.success ? `status_${p.data.booking.status}` : "respuesta_invalida" };
}

export type ResultadoCancelacionActividad =
  | { kind: "cancelled" | "simulated"; reference: string; cargo: number | null; currency: string | null }
  | { kind: "error"; code: string };

// REQ-11698
// Como en hoteles (corrida 50329492218), el tipo sale del flag pedido; la forma exacta se confirma con la primera corrida real.
export function resultadoCancelacionActividad(resp: unknown, flag: "SIMULATION" | "CANCELLATION"): ResultadoCancelacionActividad {
  const p = reservaSchema.safeParse(resp);
  if (!p.success) {
    const e = errorSchema.safeParse(resp);
    return { kind: "error", code: e.success ? e.data.error.code : "respuesta_invalida" };
  }
  const b = p.data.booking;
  // La simulación no cancela: la reserva sigue con su estado y trae el cargo que se cobraría (run 50652588788).
  if (flag === "CANCELLATION" && b.status !== "CANCELLED") return { kind: "error", code: `status_${b.status}` };
  return { kind: flag === "SIMULATION" ? "simulated" : "cancelled", reference: b.reference, cargo: b.cancelValuationAmount ?? b.total ?? null, currency: b.currency ?? null };
}
