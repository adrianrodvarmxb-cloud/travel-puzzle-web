import type { BookingRecord } from "./lib/booking-record";

/**
 * Aviso de Freetour cuando un organizador rechaza una reserva
 * (POST { refNumber, reason } a nuestra URL; requisito del Modo 2).
 *
 * No hay firma en el aviso, así que antes de actuar se confirma con Freetour
 * (GET /booking/{refNumber} vía la pasarela) que de verdad está "rejected".
 * Un aviso falso no puede hacer nada: solo reenvía el correo de una reserva
 * que ya está rechazada, y una sola vez.
 */
export type RejectionResult = "invalid" | "unknown" | "not_rejected" | "already" | "processed" | "retry";

export const REF_PATTERN = /^\d{1,9}-\d{14}-\d{1,6}$/;

interface Deps {
  findByRef(refNumber: string): Promise<BookingRecord | null>;
  /** Estado actual en Freetour, o null si no se pudo consultar. */
  freetourStatus(refNumber: string): Promise<string | null>;
  /** REQ-11057: escritura condicional; `false` = otro aviso ya la había marcado (no se vuelve a notificar). */
  setStatus(refNumber: string, status: string): Promise<boolean | void>;
  notify(record: BookingRecord, reason: string | null): Promise<unknown>;
}

// REQ-079: rechazo por webhook, confirmado con GET /booking/{refNumber} antes de avisar.
export async function handleRejection(body: unknown, deps: Deps): Promise<RejectionResult> {
  const b = (body ?? {}) as { refNumber?: unknown; reason?: unknown };
  const refNumber = typeof b.refNumber === "string" ? b.refNumber.trim() : "";
  if (!REF_PATTERN.test(refNumber)) return "invalid";
  const reason = typeof b.reason === "string" && b.reason.trim() ? b.reason.trim().slice(0, 400) : null;

  const record = await deps.findByRef(refNumber);
  if (!record) return "unknown";
  if (record.status === "rejected") return "already";

  const status = await deps.freetourStatus(refNumber);
  // Sin respuesta de Freetour no se sabe: se pide reintento para no perder el aviso.
  if (status === null) return "retry";
  if (status !== "rejected") return "not_rejected";

  // REQ-11057: solo el aviso que de verdad cambió el estado manda el correo.
  if ((await deps.setStatus(refNumber, "rejected")) === false) return "already";
  await deps.notify({ ...record, status: "rejected" }, reason);
  return "processed";
}
