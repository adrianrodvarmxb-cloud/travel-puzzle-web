// Puro · REQ-11263 (plan REQ-11153, PR 3): de la solicitud del cliente (TripRequest) a lo que se le pide al proveedor.
// Solo lo que el cliente dio: lo que el convenio pide y no tenemos queda «pendiente» en el correo (nunca se inventa).
// Nunca lleva montos, correo ni teléfono del cliente (el proveedor solo recibe lo necesario para reservar).
import { HOLD_EXPIRY_DAYS } from "@/payments/lib/hold-notices";
import type { DatosSolicitud } from "./solicitud";
import type { Pedido } from "./estado";

export interface ViajeSolicitado {
  ref: string; tripTitle: string; optionName: string | null; date: string; endDate: string | null; time: string;
  adults: number; children: number; infants: number; firstName: string; lastName: string; hotel: string;
  /** REQ-11370: edades de los menores y comentarios del cliente (los comentarios se limpian antes de salir). */
  childAges?: unknown; comments?: string | null;
  tripId?: string; // REQ-11871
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
  // REQ-12267: nombre y hotel van en una línea y sin enlaces en el correo al proveedor.
  const unaLinea = (s: string) => s.replace(/(https?:\/\/|www\.)\S*/gi, "").replace(/[\s\u0000-\u001f]+/g, " ").trim();
  const nombre = unaLinea(`${v.firstName ?? ""} ${v.lastName ?? ""}`);
  const fechas = v.endDate && v.endDate !== v.date ? `${v.date} – ${v.endDate}` : v.date;
  return {
    ref: v.ref,
    viaje: [v.tripTitle, v.optionName].map((x) => (x ?? "").trim()).filter(Boolean).join(" · "),
    fecha: v.date,
    hora: hora(v.time),
    personas: personasDe(v),
    puntoEncuentro: null,
    datos: { ...(nombre && { nombres: nombre }), fechas, ...(unaLinea(v.hotel ?? "") && { recogida: unaLinea(v.hotel ?? "") }) },
    desglose: desgloseDe(v), // REQ-11370
    opcion: (v.optionName ?? "").trim() || null,
    comentarios: limpiarComentarios(v.comments),
  };
}

/** REQ-11370: las edades de los menores, como vengan (JSON de D1 o arreglo); solo enteros 0-17. */
export function edadesDe(x: unknown): number[] {
  let a: unknown = x;
  if (typeof x === "string") { try { a = JSON.parse(x); } catch { a = []; } }
  return Array.isArray(a) ? a.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 17) : [];
}

// REQ-11370
export const desgloseDe = (v: Pick<ViajeSolicitado, "adults" | "children" | "infants" | "childAges">) => ({
  adultos: Math.max(0, v.adults | 0), menores: Math.max(0, v.children | 0), edades: edadesDe(v.childAges).slice(0, Math.max(0, v.children | 0)), infantes: Math.max(0, v.infants | 0),
});

const CORREO = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;
// Un teléfono: 8 o más dígitos con espacios, guiones, puntos o paréntesis (con + opcional).
const TELEFONO = /\+?\d[\d\s().-]{6,}\d/g;

/**
 * REQ-11370: los comentarios del cliente para el proveedor, sin su correo ni su teléfono (nunca van al proveedor).
 * null si no queda nada. El filtro de dinero y de seguimiento lo pasa armarSolicitud (si lo frena, no salen).
 */
export function limpiarComentarios(c: string | null | undefined): string | null {
  const t = (c ?? "").replace(CORREO, "[correo omitido]")
    .replace(TELEFONO, (m) => (m.replace(/\D/g, "").length >= 8 && !/^\d{4}-\d{2}-\d{2}$/.test(m.trim()) ? "[teléfono omitido]" : m)).replace(/\s+/g, " ").trim();
  return t ? t.slice(0, 500) : null;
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
