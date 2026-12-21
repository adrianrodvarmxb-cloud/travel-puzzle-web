/**
 * REQ-11699 · Transfers API de Hotelbeds (transfer-api 1.0), lógica pura del flujo de certificación:
 * disponibilidad (GET con la ruta desde/hasta/fechas/pasajeros) → reserva (POST /bookings, sin checkrates) → detalle →
 * cancelación (DELETE, primero `simulation=true` y luego real). Las respuestas se validan con Zod; lo que no cuadra
 * devuelve [] o error, nunca lanza al leer.
 */
import { z } from "zod";

export type TipoLugar = "IATA" | "ATLAS" | "GPS" | "PORT" | "STATION";
const FECHA_HORA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/;
const CODIGO = /^[A-Za-z0-9.,-]{1,40}$/; // va en la ruta: sin «/» ni espacios

// REQ-11699
export function rutaDisponibilidadTraslado(i: {
  desde: { tipo: TipoLugar; codigo: string }; hasta: { tipo: TipoLugar; codigo: string };
  ida: string; regreso?: string; adultos: number; ninos?: number; bebes?: number;
}): string {
  if (!CODIGO.test(i.desde.codigo) || !CODIGO.test(i.hasta.codigo)) throw new Error("Código de lugar inválido");
  if (!FECHA_HORA.test(i.ida) || (i.regreso !== undefined && (!FECHA_HORA.test(i.regreso) || i.regreso <= i.ida))) throw new Error("Fechas inválidas");
  const [ad, ni, be] = [i.adultos, i.ninos ?? 0, i.bebes ?? 0];
  if (![ad, ni, be].every((n) => Number.isInteger(n) && n >= 0 && n <= 30) || ad < 1) throw new Error("Pasajeros inválidos");
  const fechas = i.regreso ? `${i.ida}/${i.regreso}` : i.ida;
  return `/availability/en/from/${i.desde.tipo}/${i.desde.codigo}/to/${i.hasta.tipo}/${i.hasta.codigo}/${fechas}/${ad}/${ni}/${be}`;
}

const servicio = z.object({
  rateKey: z.string().min(1),
  direction: z.string(),
  transferType: z.string(),
  pickupInformation: z.object({ pickup: z.object({ checkPickup: z.object({ mustCheckPickupTime: z.boolean().nullable().optional() }).optional() }).optional() }).optional(),
  extras: z.array(z.unknown()).nullable().optional(),
});

export interface ServicioTraslado {
  rateKey: string;
  direccion: string;
  tipo: string;
  /** La hora de recogida se confirma antes del viaje y va en el vale (certificación, prueba 1). */
  revisarHoraRecogida: boolean;
  extras: number;
}

// REQ-11699
export function serviciosTraslado(resp: unknown): ServicioTraslado[] {
  const p = z.object({ services: z.array(servicio) }).safeParse(resp);
  if (!p.success) return [];
  return p.data.services.map((s) => ({
    rateKey: s.rateKey, direccion: s.direction, tipo: s.transferType,
    revisarHoraRecogida: s.pickupInformation?.pickup?.checkPickup?.mustCheckPickupTime === true, extras: s.extras?.length ?? 0,
  }));
}

const DETALLE_POR_TERMINAL = { IATA: "FLIGHT", STATION: "TRAIN", PORT: "CRUISE" } as const;
/** Titular de prueba: el ambiente de prueba no reserva ni cobra; nunca datos de una persona real. */
const TITULAR_PRUEBA = { name: "Prueba", surname: "Travelpuzzle", email: "reservas-prueba@example.com", phone: "+525500000000" };

// REQ-11699
export function pedidoReservaTraslado(i: {
  rateKeys: string[]; terminal: keyof typeof DETALLE_POR_TERMINAL; direccion: "ARRIVAL" | "DEPARTURE";
  codigoTransporte: string; clientReference: string; naviera?: string;
}) {
  if (!i.rateKeys.length || i.rateKeys.length > 2) throw new Error("Uno o dos traslados (ida, o ida y vuelta)");
  // Hotelbeds: vuelo y tren con código de hasta 7; crucero con código y, de preferencia, la naviera.
  if (!/^[A-Za-z0-9]{1,7}$/.test(i.codigoTransporte)) throw new Error("Código de vuelo, tren o crucero: máximo 7 letras o números");
  if (!/^[A-Za-z0-9 -]{1,20}$/.test(i.clientReference)) throw new Error("clientReference: máximo 20 letras, números, espacios o guiones");
  const detalle = { type: DETALLE_POR_TERMINAL[i.terminal], direction: i.direccion, code: i.codigoTransporte, ...(i.naviera ? { companyName: i.naviera.slice(0, 100) } : {}) };
  return {
    language: "en",
    holder: TITULAR_PRUEBA,
    transfers: i.rateKeys.map((rateKey) => ({ rateKey, transferDetails: [detalle] })),
    clientReference: i.clientReference,
    remark: "Reserva de prueba de integración",
  };
}

const num = z.union([z.string(), z.number()]).transform(Number);
const reservaSchema = z.object({
  bookings: z.array(z.object({ reference: z.string(), status: z.string(), totalAmount: num.nullable().optional(), currency: z.string().optional() })).min(1),
});
const errorSchema = z.object({ error: z.object({ code: z.string() }) });

export type ResultadoReservaTraslado = { kind: "confirmed"; reference: string } | { kind: "error"; code: string };

// REQ-11699
export function resultadoReservaTraslado(resp: unknown): ResultadoReservaTraslado {
  const p = reservaSchema.safeParse(resp);
  if (p.success && p.data.bookings[0].status === "CONFIRMED") return { kind: "confirmed", reference: p.data.bookings[0].reference };
  const e = errorSchema.safeParse(resp);
  return { kind: "error", code: e.success ? e.data.error.code : p.success ? `status_${p.data.bookings[0].status}` : "respuesta_invalida" };
}

export type ResultadoCancelacionTraslado =
  | { kind: "cancelled" | "simulated"; reference: string; cargo: number | null; currency: string | null }
  | { kind: "error"; code: string };

/** Cancelada con `totalAmount` distinto de 0 = ese es el cargo de cancelación (documentación de Hotelbeds). */
// REQ-11699
export function resultadoCancelacionTraslado(resp: unknown, simulacion: boolean): ResultadoCancelacionTraslado {
  const p = reservaSchema.safeParse(resp);
  if (!p.success) {
    const e = errorSchema.safeParse(resp);
    return { kind: "error", code: e.success ? e.data.error.code : "respuesta_invalida" };
  }
  const b = p.data.bookings[0];
  if (b.status !== "CANCELLED") return { kind: "error", code: `status_${b.status}` };
  return { kind: simulacion ? "simulated" : "cancelled", reference: b.reference, cargo: b.totalAmount ?? null, currency: b.currency ?? null };
}
