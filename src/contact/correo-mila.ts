/**
 * REQ-11689 (plan firmado por Adri el 20-12-2026; regla del PO del 11-12-2026: «Mila debe contestar estas solicitudes. Si es
 * por mail desde el mail comercial@»). Correos de Mila al viajero (acuse y recordatorio): salen de comercial@, la respuesta
 * vuelve a comercial@ y pasan por el filtro de INC-039 (`prepararCorreoMila`): firma de Mila, nunca la de otra persona.
 * REQ-11696 (Adri, 20-12-2026 05:21 UTC: «estos no, solo notificación en caso de algo relevante»): excepción a REQ-11472,
 * estos correos al viajero salen SIN copia a Adri ni a Claudia. Vigilado por los guardianes de REQ-11284 y REQ-11470.
 */
import { MILA_CORREO, MILA_REMITENTE } from "@/notifications/lib/remitente-mila";
import { prepararCorreoMila } from "@/notifications/lib/correo-mila";

export interface CorreoDeMila { to: string; from: string; replyTo: string; cc: string[]; subject: string; html: string; text: string; headers?: Record<string, string> }

/** El HTML ya trae la misma firma que el texto (lo arma `correoMila`); el filtro revisa el texto. Sin copias (REQ-11696). */
// REQ-11689, REQ-11696
export function correoDeMila(to: string, c: { subject: string; html: string; text: string }, idioma: "es" | "en"): CorreoDeMila {
  const p = prepararCorreoMila({ to: [to], text: c.text }, { presentar: false, idioma });
  if (!p.ok) throw new Error(`correo de Mila detenido: ${p.motivo}`);
  return { to, from: MILA_REMITENTE, replyTo: MILA_CORREO, cc: [], subject: c.subject, html: c.html, text: p.correo.text };
}
