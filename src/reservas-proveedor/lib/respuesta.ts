// Puro · REQ-11258 (plan REQ-11153, gate A firmado): clasifica un correo de respuesta del proveedor.
// Se reconoce por el folio del asunto ([TP-…]) o por el hilo (In-Reply-To / References = messageId de la solicitud).
// Un rechazo claro → 'rechazada'. Todo lo demás («ok», «sí», cambio de hora, pregunta, confirmación por texto) →
// 'revision': se le pide usar el botón y se avisa al PO. Un correo NUNCA confirma por sí solo.

export interface CorreoEntrante { asunto: string; texto: string; inReplyTo?: string | null; references?: string[] | null }
export interface SolicitudAbierta { folio: string; messageId: string | null }
export interface Clasificacion { folio: string; estado: "rechazada" | "revision"; motivo: "rechazo_claro" | "requiere_revision" }

const limpiarId = (s: string) => s.trim().replace(/^<|>$/g, "").toLowerCase();

// REQ-11258: folio del asunto (acepta «Re:», «RE:», «Fwd:» delante).
export function folioDelAsunto(asunto: string): string | null {
  const m = (asunto ?? "").match(/\[(TP-[A-Z0-9][A-Z0-9-]*)\]/i);
  return m ? m[1].toUpperCase() : null;
}

/** REQ-11258: solo lo que escribió el proveedor (sin la cita del correo anterior). */
export function textoPropio(texto: string): string {
  const lineas: string[] = [];
  for (const l of (texto ?? "").split(/\r?\n/)) {
    if (/^\s*(on .+ wrote:|el .+ escribi[oó]:|-{2,}\s*(original message|mensaje original)|from:\s|de:\s)/i.test(l)) break;
    if (/^\s*>/.test(l)) continue;
    lineas.push(l);
  }
  return lineas.join("\n").trim();
}

const RECHAZO = /\b(no hay (lugar|disponibilidad|cupo|espacio)|sin (disponibilidad|cupo|lugar)|no tenemos (disponibilidad|lugar|cupo|espacio)|no (podemos|es posible) (confirmar|aceptar|operar)|(est[aá]|estamos) (completo|lleno|agotado)s?|agotad[oa]s?|no availability|not available|fully booked|sold out|(cannot|can't|can not|unable to) (confirm|accept|operate))\b/i;
// Lo que convierte un «no» en algo a revisar: alternativa, pregunta, otra hora o fecha.
const MATIZ = /(\?|\bpero\b|\bsin embargo\b|\bbut\b|\bhowever\b|\balternativ|\botra (fecha|hora|opci[oó]n)|\banother (date|time|option)|\binstead\b|\ben (su|lugar)\b.*\bpodemos\b|\bwe (can|could) offer\b|\bpodemos ofrecer\b|\b\d{1,2}[:.]\d{2}\b|\b\d{1,2}\s?(am|pm|hrs?|h)\b)/i;

// REQ-11258: ¿es un rechazo claro y sin matices?
export function esRechazoClaro(texto: string): boolean {
  const propio = textoPropio(texto);
  return RECHAZO.test(propio) && !MATIZ.test(propio);
}

/**
 * REQ-11258: a qué solicitud corresponde y en qué estado queda. null si no es respuesta de ninguna solicitud abierta.
 * Por hilo primero (es lo más seguro); si no, por el folio del asunto.
 */
export function clasificarRespuesta(c: CorreoEntrante, abiertas: SolicitudAbierta[]): Clasificacion | null {
  const ids = [c.inReplyTo ?? "", ...(c.references ?? [])].filter(Boolean).map(limpiarId);
  const porHilo = abiertas.find((s) => s.messageId && ids.includes(limpiarId(s.messageId)));
  const folioAsunto = folioDelAsunto(c.asunto);
  const porFolio = folioAsunto ? abiertas.find((s) => s.folio.toUpperCase() === folioAsunto) : undefined;
  const s = porHilo ?? porFolio;
  if (!s) return null;
  return esRechazoClaro(c.texto)
    ? { folio: s.folio, estado: "rechazada", motivo: "rechazo_claro" }
    : { folio: s.folio, estado: "revision", motivo: "requiere_revision" };
}
