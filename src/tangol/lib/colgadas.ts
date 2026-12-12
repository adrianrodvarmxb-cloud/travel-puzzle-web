/**
 * REQ-11345 · Reservas de Tangol que se quedaron en RESERVING (el Worker se cortó a media llamada y el webhook repetido
 * sale «duplicate»). Se consulta `GetBookingDetails` (solo lectura) y se usa la decisión existente (`decideAfterDetails`),
 * pero aquí NUNCA se cobra ni se libera: se guarda el estado real y se avisa para que el PO decida. Puro.
 */
import type { BookingDecision } from "./booking-decision";
import type { TangolBookingStatus } from "../booking";

export const RESERVING_LIMITE_MIN = 15;

/** D1 guarda CURRENT_TIMESTAMP como «AAAA-MM-DD HH:MM:SS» en UTC. */
function fechaD1(s: string): number {
  const iso = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s) ? `${s.replace(" ", "T")}Z` : s;
  return Date.parse(iso);
}

// REQ-11345
export function estaColgada(updatedAt: string, now: Date): boolean {
  const t = fechaD1(updatedAt);
  return Number.isFinite(t) && now.getTime() - t > RESERVING_LIMITE_MIN * 60_000;
}

// REQ-11345
export function refDeUuid(uuid: string): string | null {
  return uuid.startsWith("tangol:") && uuid.length > 7 ? uuid.slice(7) : null;
}

export interface ResolucionColgada { status: TangolBookingStatus; supplierReference: string | null; asunto: string; texto: string }

// REQ-11345
export function resolverColgada(d: BookingDecision, ref: string): ResolucionColgada {
  const asunto = (s: string) => `Tangol ${ref}: ${s}`;
  if (d.action === "capture") {
    return {
      status: "CONFIRMED", supplierReference: d.bookingConfirmation, asunto: asunto("se había quedado «reservando»; Tangol sí la confirmó"),
      texto: `La reserva se quedó a medias (el proceso se cortó). Tangol la tiene confirmada con el número ${d.bookingConfirmation}. La tarjeta sigue retenida: no se cobró solo. Revisa el monto y cobra desde el panel (al cobrar, el cliente recibe el voucher), o cancela con Tangol.`,
    };
  }
  if (d.action === "release") {
    return {
      status: "REJECTED", supplierReference: null, asunto: asunto("se había quedado «reservando»; Tangol no la tiene"),
      texto: `La reserva se quedó a medias. ${d.reason}. La tarjeta sigue retenida: no se liberó sola. Confírmalo con Tangol y libérala desde el gestor.`,
    };
  }
  return {
    status: "PENDING_REVIEW", supplierReference: null, asunto: asunto("se quedó «reservando»: revisar a mano"),
    texto: `La reserva se quedó a medias y la consulta a Tangol no aclaró el estado${d.action === "review" ? ` (${d.reason})` : ""}. La tarjeta sigue retenida: ni se cobró ni se liberó. Consulta la reserva ${ref} con Tangol antes de cobrar o liberar desde el gestor.`,
  };
}
