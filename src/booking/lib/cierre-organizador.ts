/**
 * REQ-11361 (frente #1206; auditoría con API, hallazgo 21): cuando el cron ve que FREETOUR ya no tiene la reserva
 * activa, qué correo le toca al cliente. Rechazada → «no pudo confirmarse» (A3); cancelada → «el organizador canceló»;
 * cualquier otro estado (spam, desconocido) → ninguno: no se le dice al cliente algo que no se sabe. Puro.
 */
export type CierreOrganizador = { kind: "rejected" } | { kind: "canceled"; byOrganizer: true } | null;

// REQ-11361
export function correoDeCierre(status: string): CierreOrganizador {
  const s = status.trim().toLowerCase();
  if (s === "rejected") return { kind: "rejected" };
  if (s === "canceled" || s === "cancelled") return { kind: "canceled", byOrganizer: true };
  return null;
}
