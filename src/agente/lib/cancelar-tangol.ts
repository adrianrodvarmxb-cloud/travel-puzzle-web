/**
 * REQ-11398 (parte 2 de 2) · Mila cancela por el cliente su reserva de Tangol (decisión del PO, 13-12-2026 01:35 UTC,
 * opción A + «Mila hace retención»: «el cliente cancela solo su reserva de Tangol (Mi cuenta o Mila) dentro del plazo sin
 * cargo; Mila primero ofrece cambio de fecha (un escalón); el PO solo aprueba el reembolso»). Puro: sin red ni base.
 * - Un solo escalón de retención: sin `retencionOfrecida`, Mila ofrece cambiar la fecha antes de cancelar.
 * - Solo dentro del plazo sin cargo (`tangolCancelWindow`, REQ-10562); fuera de plazo, sin plazo o sin confirmar: lo ve el equipo.
 * - Nunca reembolsa; al cliente nunca se le dan montos, netos ni penalidades.
 * Las respuestas usan los códigos que Mila ya entiende (`retencion`, `proveedor_api`, `ok`): no cambia su contrato.
 */
import type { CancelDeps, CancelResult } from "../../tangol/cancel";
import type { CancelWindow } from "../../tangol/lib/cancel-decision";
import { selfCancelPreview } from "../../accounts/lib/self-cancel";

export const RETENCION_TANGOL =
  "Antes de cancelar, ofrécele cambiar la fecha de su reserva en lugar de cancelarla (lo pedimos al operador, sujeto a lugar). Si aun así quiere cancelar, dentro del plazo sin cargo se cancela sin costo.";

export type PlanCancelTangol =
  | { ok: false; code: "retencion" | "proveedor_api"; motivo: string }
  | { ok: true; tipo: "cancelar_tangol"; fechaLimite: string; mensaje: string };

const EQUIPO = "El equipo la revisa con el operador y te confirmamos por aquí.";

// REQ-11398
export function planCancelTangol(ventana: CancelWindow, retencionOfrecida: boolean): PlanCancelTangol {
  const p = selfCancelPreview(ventana);
  if (p.action === "advisor") return { ok: false, code: "proveedor_api", motivo: `${p.reason} ${EQUIPO}` };
  if (!retencionOfrecida) return { ok: false, code: "retencion", motivo: RETENCION_TANGOL };
  return {
    ok: true, tipo: "cancelar_tangol", fechaLimite: p.deadlineLabel,
    mensaje: `Puedes cancelar sin cargo hasta el ${p.deadlineLabel}. Al confirmarlo, tu reserva se cancela con el operador y te llega la confirmación por correo.`,
  };
}

export type ResultadoCancelTangol =
  | { ok: true; hecho: "cancelar"; mensaje: string }
  | { ok: false; code: "proveedor_api"; motivo: string };

/** Lo que Mila le dice al cliente tras pedir la cancelación a Tangol. */
// REQ-11398
export function resultadoCancelTangol(r: CancelResult | null): ResultadoCancelTangol {
  if (r?.ok) return { ok: true, hecho: "cancelar", mensaje: "Listo: tu reserva quedó cancelada sin cargo. Te enviamos la confirmación por correo y te avisamos cuando se procese tu reembolso." };
  if (r?.code === "duplicate") return { ok: true, hecho: "cancelar", mensaje: "Ya recibimos tu cancelación. En unos minutos te llega la confirmación por correo." };
  if (r?.code === "review") return { ok: true, hecho: "cancelar", mensaje: "Estamos confirmando tu cancelación con el operador. Te escribimos por correo en cuanto tengamos respuesta." };
  if (r?.code === "rejected") return { ok: false, code: "proveedor_api", motivo: `El operador no aceptó la cancelación y la reserva sigue confirmada. ${EQUIPO}` };
  if (r?.code === "advisor") return { ok: false, code: "proveedor_api", motivo: `Ya no se puede cancelar sin cargo en automático. ${EQUIPO}` };
  return { ok: false, code: "proveedor_api", motivo: `No se pudo completar la cancelación con el operador. ${EQUIPO}` };
}

/**
 * El aviso al PO dice que la pidió el cliente a Mila por WhatsApp, tras la retención, y que el reembolso lo aprueba él.
 * Envuelve `notifyTeam` sin tocar `cancelTangolBooking` (OCP).
 */
// REQ-11398
export function porMila(d: CancelDeps): CancelDeps {
  return {
    ...d,
    notifyTeam: (m) =>
      d.notifyTeam({
        subject: `${m.subject} (la pidió el cliente a Mila)`,
        text: `El cliente le pidió la cancelación a Mila por WhatsApp, dentro del plazo sin cargo, después de que Mila le ofreció cambiar la fecha. ${m.text} El reembolso no sale solo: apruébalo tú cuando Tangol devuelva.`,
      }),
  };
}
