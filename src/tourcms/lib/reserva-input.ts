/**
 * REQ-11174 · Datos para reservar en TourCMS una solicitud de Extime con la tarjeta retenida (mismo camino que Tangol,
 * REQ-10565: retención → reserva con el proveedor → cobro solo si confirma; regla del PO del 16-12-2026).
 * Adultos, niños y bebés de la solicitud van a la tarifa de Show Tour de su categoría de edad (agecat a, c, i);
 * si falta la tarifa o hay dos de la misma edad, null: la reserva se hace a mano y nunca se adivina. Puro.
 */
import type { Tarifa } from "./compra";
import { extimeTourIdParaTrip } from "./catalogo";

export interface SolicitudExtime {
  ref: string;
  kind: string;
  tripId: string;
  date: string;
  time: string;
  adults: number;
  children: number;
  infants: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  notes: string;
}

export interface EntradaReservaExtime {
  tourId: number;
  date: string;
  startTime?: string;
  rates: Record<string, number>;
  totalCustomers: number;
  agentRef: string;
  /** Titular (leadpax): TourCMS pide tel_mobile del titular en los productos de prueba. */
  lead: { firstname: string; surname: string; email: string; telMobile: string };
}

/** Marca única de la reserva de Extime en `OctoBooking.uuid` (un solo intento por solicitud). */
// REQ-11174
export const extimeBookingUuid = (ref: string) => `extime-tourcms:${ref}`;

// REQ-11174
export function entradaReservaExtime(s: SolicitudExtime, tarifas: Tarifa[], mapa: Record<string, number>): EntradaReservaExtime | null {
  if (s.kind !== "reserva" || !/^\d{4}-\d{2}-\d{2}$/.test(s.date)) return null;
  const tourId = extimeTourIdParaTrip(s.tripId, mapa);
  if (!tourId) return null;
  const rates: Record<string, number> = {};
  for (const [cat, n] of [["a", s.adults], ["c", s.children], ["i", s.infants]] as const) {
    if (!n) continue;
    const deEsaEdad = tarifas.filter((t) => t.agecat === cat);
    if (deEsaEdad.length !== 1 || n < deEsaEdad[0].minimo || n > deEsaEdad[0].maximo) return null;
    rates[deEsaEdad[0].rateId] = n;
  }
  const totalCustomers = s.adults + s.children + s.infants;
  if (totalCustomers < 1 || !s.firstName.trim() || !s.lastName.trim()) return null;
  return {
    tourId, date: s.date, startTime: /^\d{2}:\d{2}$/.test(s.time) ? s.time : undefined, rates, totalCustomers, agentRef: s.ref,
    lead: { firstname: s.firstName.trim(), surname: s.lastName.trim(), email: s.email.trim(), telMobile: s.phone.trim() },
  };
}
