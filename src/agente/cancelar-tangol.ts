/**
 * REQ-11398 (parte 2 de 2) · I/O: Mila cancela por el titular su reserva de Tangol, tras el escalón de retención y dentro
 * del plazo sin cargo. Dependencias por parámetro (DIP); las reglas viven en `lib/cancelar-tangol.ts` y la cancelación en
 * `cancelTangolBooking` (REQ-10562, REQ-11343). Devuelve null si la cancelación automática está apagada
 * (`TANGOL_RESERVA_AUTO_ENABLED`) o no hay reserva guardada: entonces sigue la regla de siempre (lo ve el equipo).
 */
import { cancelTangolBooking, type CancelDeps } from "../tangol/cancel";
import { tangolCancelWindow } from "../tangol/lib/cancel-decision";
import { planCancelTangol, porMila, resultadoCancelTangol, type PlanCancelTangol, type ResultadoCancelTangol } from "./lib/cancelar-tangol";

export type SalidaCancelTangol = { tipo: "plan"; plan: PlanCancelTangol } | { tipo: "hecho"; res: Extract<ResultadoCancelTangol, { ok: true }> };

// REQ-11398
export async function cancelarTangolPorMila(ref: string, p: { retencionOfrecida: boolean; soloPlan: boolean }, d: CancelDeps): Promise<SalidaCancelTangol | null> {
  if (!d.enabled) return null;
  const b = await d.loadBooking(ref);
  if (!b) return null;
  const plan = planCancelTangol(tangolCancelWindow(b, d.now()), p.retencionOfrecida);
  if (!plan.ok || p.soloPlan) return { tipo: "plan", plan };
  const r = await cancelTangolBooking(ref, porMila(d)).catch((e) => {
    console.error(`[agente] cancelar Tangol ${ref}:`, (e as Error)?.message ?? e);
    return null;
  });
  const res = resultadoCancelTangol(r);
  // Si el operador no canceló, Mila lo registra y el equipo lo ve (mismo código que ya entiende: `proveedor_api`).
  return res.ok ? { tipo: "hecho", res } : { tipo: "plan", plan: res };
}
