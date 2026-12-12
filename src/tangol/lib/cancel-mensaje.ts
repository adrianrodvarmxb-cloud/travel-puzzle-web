/** REQ-11343 · Qué le dice el gestor al PO tras pedir la cancelación a Tangol, y con qué código HTTP. Puro. */
import type { CancelResult } from "../cancel";

const ASESOR: Record<string, string> = {
  not_confirmed: "La reserva no está confirmada con número de Tangol; no se puede cancelar desde aquí.",
  no_date: "La reserva no tiene una fecha válida; cancélala con Tangol a mano.",
  no_window: "Tangol no informó el plazo de cancelación sin cargo de esta opción; cancélala con Tangol a mano.",
  out_of_window: "Ya pasó el plazo de cancelación sin cargo; si el cliente insiste, cancélala con Tangol a mano (puede haber penalidad).",
};

const CODIGO: Record<string, { texto: string; http: number }> = {
  disabled: { texto: "La cancelación con Tangol está apagada.", http: 404 },
  not_found: { texto: "No hay reserva de Tangol para esta solicitud.", http: 404 },
  duplicate: { texto: "La cancelación ya se pidió; espera el aviso por correo.", http: 409 },
  rejected: { texto: "Tangol no aceptó la cancelación; la reserva sigue confirmada. Revisa el correo del aviso.", http: 502 },
  review: { texto: "Tangol no respondió claro. Revisa la reserva con Tangol antes de reembolsar (te llegó un aviso).", http: 502 },
};

// REQ-11343
export function mensajeCancelacion(r: CancelResult): { texto: string; http: number } {
  if (r.ok) return { texto: "Tangol canceló la reserva. Se avisó al cliente; el reembolso lo haces cuando Tangol devuelva.", http: 200 };
  if (r.code === "advisor") return { texto: ASESOR[r.reason] ?? "Cancélala con Tangol a mano.", http: 409 };
  return CODIGO[r.code] ?? { texto: "No se pudo cancelar.", http: 500 };
}
