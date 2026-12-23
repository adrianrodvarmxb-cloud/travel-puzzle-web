/**
 * REQ-11398 · El cliente cancela él mismo su reserva de Tangol desde Mi cuenta (decisión del PO, 13-12-2026 01:35 UTC,
 * opción A + «Mila hace retención»; cita REQ-11343). Puro: sin red ni base.
 * - Solo dentro del plazo sin cargo (`tangolCancelWindow`); fuera de plazo o sin plazo, lo atiende Mila.
 * - Un solo escalón de retención: antes de confirmar se ofrece cambiar la fecha con Mila; si dice que no, se cancela.
 * - Nunca reembolsa: el aviso al PO dice que el reembolso lo aprueba él cuando Tangol devuelva (regla del 11-12-2026).
 * - Al cliente nunca se le dan montos, netos ni penalidades: solo el estado.
 */
import type { CancelDeps, CancelResult } from "../../tangol/cancel";
import type { AdvisorReason, CancelWindow } from "../../tangol/lib/cancel-decision";

export type SelfCancelCode = "ok" | "advisor" | "duplicate" | "rejected" | "review" | "error";

/** Lo que el cliente ve tras pedir la cancelación. */
const MENSAJE: Record<SelfCancelCode, string> = {
  ok: "Listo: tu reserva quedó cancelada sin cargo. Te enviamos la confirmación por correo. Te reembolsamos el total de lo que pagaste, en pesos, en cuanto el operador nos regrese el pago; te avisamos cuando salga.", // REQ-11403
  advisor: "Esta reserva ya no se puede cancelar sin cargo desde aquí. Escríbele a Mila y te ayudamos con tus opciones.",
  duplicate: "Ya recibimos tu cancelación. En unos minutos te llega la confirmación por correo.",
  rejected: "El operador no aceptó la cancelación y tu reserva sigue confirmada. Escríbele a Mila y lo resolvemos contigo.",
  review: "Estamos confirmando tu cancelación con el operador. Te escribimos por correo en cuanto tengamos respuesta.",
  error: "No pudimos procesar tu cancelación. Escríbele a Mila y lo resolvemos contigo.",
};

// REQ-11398
export function selfCancelCode(r: CancelResult | null): SelfCancelCode {
  if (!r) return "error";
  if (r.ok) return "ok";
  if (r.code === "advisor") return "advisor";
  if (r.code === "duplicate" || r.code === "rejected" || r.code === "review") return r.code;
  return "error";
}

// REQ-11398
export function selfCancelMessage(code: string | null | undefined): string | null {
  return code && Object.hasOwn(MENSAJE, code) ? MENSAJE[code as SelfCancelCode] : null;
}

const RAZON: Record<AdvisorReason, string> = {
  not_confirmed: "Tu reserva todavía no está confirmada por el operador, así que no se puede cancelar desde aquí.",
  no_date: "No tenemos la fecha de tu reserva, así que no se puede cancelar desde aquí.",
  no_window: "El operador no informó el plazo para cancelar sin cargo, así que esta cancelación la atiende Mila.",
  out_of_window: "Ya pasó el plazo para cancelar sin cargo, así que esta cancelación la atiende Mila.",
};

export type SelfCancelPreview =
  | { action: "cancel"; deadlineLabel: string }
  | { action: "advisor"; reason: string };

/** Fecha límite en palabras, en UTC (la ventana se cuenta desde las 00:00 UTC del día del tour; REQ-10562). */
function deadlineLabel(iso: string): string {
  const d = new Date(iso);
  const meses = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${d.getUTCDate()} de ${meses[d.getUTCMonth()]} de ${d.getUTCFullYear()}, ${hh}:${mm} (hora UTC)`;
}

// REQ-11398
export function selfCancelPreview(w: CancelWindow): SelfCancelPreview {
  return w.action === "cancel" ? { action: "cancel", deadlineLabel: deadlineLabel(w.deadline) } : { action: "advisor", reason: RAZON[w.reason] };
}

/** Texto prellenado para Mila: cambio de fecha (retención) o ayuda. Sin montos. */
// REQ-11398
export function milaHref(whatsapp: string | null | undefined, ref: string, kind: "fecha" | "ayuda"): string {
  const wa = (whatsapp ?? "").replace(/\D/g, "");
  if (!wa) return "/contacto";
  const text = kind === "fecha"
    ? `Hola Mila, en lugar de cancelar quiero cambiar la fecha de mi reserva ${ref}.`
    : `Hola Mila, necesito ayuda para cancelar mi reserva ${ref}.`;
  return `https://wa.me/${wa}?text=${encodeURIComponent(text)}`;
}

/**
 * El aviso al PO dice que la pidió el cliente desde Mi cuenta y que el reembolso lo aprueba él.
 * Envuelve `notifyTeam` sin tocar lo demás (OCP: `cancelTangolBooking` no cambia).
 */
// REQ-11398
export function porCliente(d: CancelDeps): CancelDeps {
  return {
    ...d,
    notifyTeam: (m) =>
      d.notifyTeam({
        subject: `${m.subject} (la pidió el cliente desde Mi cuenta)`,
        text: `El cliente pidió la cancelación desde Mi cuenta, dentro del plazo sin cargo. ${m.text} El reembolso no sale solo: apruébalo tú cuando Tangol devuelva.`,
      }),
  };
}
