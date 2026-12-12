// Puro · REQ-11263 (plan REQ-11153, PR 3): de la solicitud del cliente (TripRequest) a lo que se le pide al proveedor.
// Solo lo que el cliente dio: lo que el convenio pide y no tenemos queda «pendiente» en el correo (nunca se inventa).
// Nunca lleva montos, correo ni teléfono del cliente (el proveedor solo recibe lo necesario para reservar).
import { HOLD_EXPIRY_DAYS } from "@/payments/lib/hold-notices";
import type { DatosSolicitud } from "./solicitud";
import type { Pedido } from "./estado";

export interface ViajeSolicitado {
  ref: string; tripTitle: string; optionName: string | null; date: string; endDate: string | null; time: string;
  adults: number; children: number; infants: number; firstName: string; lastName: string; hotel: string;
}

const DIA = 86_400_000;

// REQ-11263
export const personasDe = (v: Pick<ViajeSolicitado, "adults" | "children" | "infants">) =>
  Math.max(0, v.adults | 0) + Math.max(0, v.children | 0) + Math.max(0, v.infants | 0);

const hora = (t: string): string | null => {
  const m = (t ?? "").trim().match(/^(\d{1,2}):(\d{2})/);
  return m ? `${m[1].padStart(2, "0")}:${m[2]}` : null;
};

/** REQ-11263: datos del correo de solicitud (lib/solicitud.ts). */
export function datosDeViaje(v: ViajeSolicitado): DatosSolicitud {
  const nombre = `${v.firstName ?? ""} ${v.lastName ?? ""}`.trim();
  const fechas = v.endDate && v.endDate !== v.date ? `${v.date} – ${v.endDate}` : v.date;
  return {
    ref: v.ref,
    viaje: [v.tripTitle, v.optionName].map((x) => (x ?? "").trim()).filter(Boolean).join(" · "),
    fecha: v.date,
    hora: hora(v.time),
    personas: personasDe(v),
    puntoEncuentro: null,
    datos: { ...(nombre && { nombres: nombre }), fechas, ...(v.hotel?.trim() && { recogida: v.hotel.trim() }) },
  };
}

/** REQ-11263: lo que se guarda en ReservaSolicitud.detalle para validar el «Confirmo» (sin montos). */
export function pedidoDeViaje(v: ViajeSolicitado): Pedido {
  return { fecha: v.date, hora: hora(v.time), personas: personasDe(v), puntoEncuentro: null };
}

/**
 * REQ-11263: inicio del tour para el corte. Sin zona del destino en la solicitud, se toma la fecha a las 00:00 UTC
 * (o la hora pedida en UTC): adelanta el corte unas horas como mucho, nunca lo atrasa más de un día.
 */
export function inicioTour(v: Pick<ViajeSolicitado, "date" | "time">): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test((v.date ?? "").trim())) return null;
  const t = Date.parse(`${v.date.trim()}T${hora(v.time) ?? "00:00"}:00.000Z`);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

/** REQ-11263: Stripe suelta la retención a los ~7 días (REQ-3484); es el `capture_before` que usa el corte. */
export const captureBefore = (heldAt: Date | string): string | null => {
  const t = typeof heldAt === "string" ? Date.parse(heldAt) : heldAt.getTime();
  return Number.isFinite(t) ? new Date(t + HOLD_EXPIRY_DAYS * DIA).toISOString() : null;
};
