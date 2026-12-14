/**
 * REQ-11409 · Qué hace el enlace del correo de la oferta. Puro.
 * - Oferta vigente: lleva al paso de reserva de ese evento con la fecha, la hora y el idioma del tour.
 * - Vencida, cancelada o inexistente: página «este enlace ya venció» (el lugar pasó al siguiente).
 * La baja nunca se hace con un GET (los antivirus de correo abren los enlaces): la página pide confirmar con un botón.
 */
import { offerValid } from "./queue";
import type { EntryRow } from "../repo";

export type LinkOutcome = { kind: "reserve"; url: string } | { kind: "confirm-baja" } | { kind: "expired" } | { kind: "invalid" };

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

/** Ruta del paso de reserva del evento (la misma que arma el calendario de la ficha). */
// REQ-11409
export function reservePath(e: Pick<EntryRow, "producto" | "fecha" | "hora" | "extra">): string {
  const q = new URLSearchParams();
  const lengua = str(e.extra.lenguaTour);
  if (lengua) q.set("language", lengua);
  q.set("date", e.fecha);
  if (e.hora) q.set("time", e.hora);
  const tour = str(e.extra.tour);
  if (tour) q.set("tour", tour);
  return `/events/${encodeURIComponent(e.producto)}?${q.toString()}`;
}

// REQ-11409
export function linkOutcome(e: EntryRow | null, now: Date, baja: boolean): LinkOutcome {
  if (!e) return { kind: "invalid" };
  if (baja) return e.estado === "offered" || e.estado === "waiting" ? { kind: "confirm-baja" } : { kind: "expired" };
  return offerValid({ status: e.estado, expiresAt: e.expiresAt }, now) ? { kind: "reserve", url: reservePath(e) } : { kind: "expired" };
}
