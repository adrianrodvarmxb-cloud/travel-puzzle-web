/**
 * REQ-11418 · REQ-11419 (frente #1206; INC-036): candado antes de cada recordatorio de un viaje con reserva por API.
 * La base puede decir CONFIRMED aunque la reserva ya no exista con el operador (p. ej. cancelada directo con Tangol,
 * sin pasar por el sitio). Antes de mandar «Tu tour es en 2 días» se consulta en vivo al operador. Puro: decide quién
 * pide candado, traduce el estado de OCTO, arma el aviso al PO y dice qué solicitudes ya no son vigentes.
 * Nada de aquí cancela con el operador, cobra ni reembolsa.
 */

export type EstadoOperador = "confirmed" | "canceled" | "unknown";

export interface ReservaOperador {
  provider: string;
  status: string;
  supplierReference: string | null;
  /** uuid de la fila OctoBooking (en Big Bus es el uuid OCTO con el que se consulta). */
  uuid?: string;
}

/** Proveedores de la tabla OctoBooking que se pueden consultar en vivo. */
export const PROVEEDOR_TANGOL = "tangol";
export const PROVEEDOR_BIGBUS = "bigbus-octo";

/**
 * ¿Hay que consultar al operador antes de un recordatorio? Tangol solo con su número OX (por folio SOL-… Tangol
 * responde «unknown» a las reservas reales, REQ-11337); Big Bus con el uuid OCTO.
 */
// REQ-11418
export function requiereCandado(v: { reserva: ReservaOperador | null }): boolean {
  const r = v.reserva;
  if (!r || r.status !== "CONFIRMED") return false;
  if (r.provider === PROVEEDOR_TANGOL) return !!r.supplierReference?.trim();
  if (r.provider === PROVEEDOR_BIGBUS) return !!r.uuid?.trim();
  return false;
}

/** Estado de una reserva OCTO (Ventrata) en los términos del candado. */
// REQ-11418
export function estadoOcto(status: string | null | undefined): EstadoOperador {
  const s = String(status ?? "").trim().toUpperCase();
  if (s === "CANCELLED" || s === "EXPIRED") return "canceled";
  if (s === "CONFIRMED" || s === "REDEEMED") return "confirmed";
  return "unknown";
}

/** Marca de correos para avisar al PO una sola vez (la misma clave que la vigilancia, REQ-11362: no se duplica). */
// REQ-11418
export const KIND_CANCELADA_OPERADOR = "viaje_vigilancia_cancelada";

/** Aviso interno al PO: el operador ya no tiene la reserva y se frenó el recordatorio. */
// REQ-11418
export function avisoCanceladaPorOperador(
  v: { ref: string; tripTitle: string; date: string; reserva: ReservaOperador | null },
  adminUrl: string,
): { subject: string; text: string } {
  const operador = v.reserva?.provider === PROVEEDOR_BIGBUS ? "Big Bus" : "Tangol";
  const subject = `Recordatorio frenado ${v.ref} · ${operador} la marca CANCELADA`;
  const text = [
    `Folio: ${v.ref}`, `Tour: ${v.tripTitle}`, `Fecha: ${v.date}`, `Confirmación de ${operador}: ${v.reserva?.supplierReference ?? v.reserva?.uuid ?? "—"}`, "",
    `${operador} dice que la reserva está CANCELADA, pero en el sitio seguía confirmada (¿se canceló directo con el operador?).`,
    "No se mandó el recordatorio al cliente y la reserva quedó CANCELLED en la base del sitio.",
    "No se movió dinero: la solicitud sigue como estaba; decide tú si hay devolución o aviso al cliente.", "",
    `Panel: ${adminUrl}`,
  ].join("\n");
  return { subject, text };
}

/** Estados de TripRequest que ya no llevan recordatorio ni reseña (cancelada, reembolsada, cerrada, fallida o vencida). */
const NO_VIGENTE = /cancel|refund|reembols|closed|failed|expired/i;

/** ¿La solicitud sigue vigente para el acompañamiento? (sin estado: lo decide la consulta). */
// REQ-11419
export function solicitudVigente(status: string | null | undefined): boolean {
  return !status || !NO_VIGENTE.test(status);
}

/** Reserva con el operador cancelada (o cancelándose) en la base del sitio. */
// REQ-11419
export function reservaCancelada(r: { status: string } | null): boolean {
  return r?.status === "CANCELLED" || r?.status === "CANCELLING";
}
