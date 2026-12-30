/**
 * REQ-248: orquesta el envío del formulario. Recibe sus dependencias por parámetro (DIP); no importa Resend.
 * Un correo al buzón del equipo, con reply-to del viajero. No se guarda nada en la base (sin migración).
 * REQ-11246 (reemplaza el «nunca se escribe al viajero» de REQ-248): tras avisar al equipo, un acuse de texto fijo al
 * viajero con el botón de WhatsApp con Mila; no repite nada de lo que escribió, y si falla no tumba el envío.
 * REQ-11689: el acuse lo manda Mila desde comercial@ (sobre de `correo-mila.ts`). REQ-11690: si el seguimiento está
 * encendido, el botón lleva el código oculto del lead y se guarda la fila para el único recordatorio (REQ-11691).
 */
import { spamReason, type InboundMessage } from "./schemas/message";
import { buildContactEmail } from "./lib/email";
import { buildAcuseEmail } from "./lib/acuse";
import { correoDeMila } from "./correo-mila";
import type { NuevoLead } from "./seguimiento";

export interface ContactMail { to: string; replyTo: string; subject: string; html: string; text: string; from?: string; cc?: string[] }

export interface ContactDeps {
  enabled: boolean;
  teamInbox: string;
  send: (mail: ContactMail) => Promise<string>;
  log: (line: string) => void;
  /** REQ-11246: si viene, se manda el acuse al viajero (número de WhatsApp de Mila y logo del correo). */
  acuse?: { whatsapp?: string; logoUrl: string };
  /** REQ-12262: tope de acuses por destinatario; el aviso al equipo sale siempre. */
  permitirAcuse?: (email: string) => Promise<boolean>;
  /** REQ-11690: solo con RECORDATORIO_CONTACTO_ON. Código nuevo para el botón y guardado de la fila. */
  seguimiento?: { nuevoCodigo: () => string; guardar: (l: NuevoLead) => Promise<void>; now: () => Date };
}

export type ContactResult = { ok: true } | { ok: false; error: "no-disponible" | "envio" };

export async function submitContact(m: InboundMessage, d: ContactDeps): Promise<ContactResult> {
  if (!d.enabled || !d.teamInbox) return { ok: false, error: "no-disponible" };
  const spam = spamReason(m);
  // REQ-11997: la regla de enlaces puede atrapar a una persona; esos llegan marcados para revisión, sin acuse.
  if (spam && spam !== "enlaces") {
    d.log(`[${m.kind}] descartado (${spam})`);
    return { ok: true };
  }
  try {
    const mail = buildContactEmail(m);
    await d.send({ to: d.teamInbox, replyTo: m.email, ...mail, ...(spam && { subject: `[Revisar: enlaces] ${mail.subject}` }) });
  } catch (e) {
    d.log(`[contacto] no se envió: ${(e as Error).message}`);
    return { ok: false, error: "envio" };
  }
  // REQ-11246: el acuse va después del aviso al equipo; si falla, el mensaje ya llegó y la persona ve «enviado».
  if (d.acuse && !spam && (!d.permitirAcuse || (await d.permitirAcuse(m.email)))) {
    const codigo = d.seguimiento?.nuevoCodigo();
    const lang = m.language === "es" ? "es" : "en";
    try {
      await d.send(correoDeMila(m.email, buildAcuseEmail(m, { ...d.acuse, codigo }), lang)); // REQ-11689
    } catch (e) {
      d.log(`[contacto] acuse no enviado: ${(e as Error).message}`);
      return { ok: true };
    }
    // REQ-11690: solo si el acuse salió (sin acuse no hay botón ni recordatorio). Si falla, el envío sigue «ok».
    if (d.seguimiento && codigo) {
      await d.seguimiento
        .guardar({ id: codigo, email: m.email, idioma: lang, tipo: m.kind, tema: m.kind === "contacto" ? m.topic : null, now: d.seguimiento.now() })
        .catch((e) => d.log(`[contacto] seguimiento no guardado: ${(e as Error).message}`));
    }
  }
  return { ok: true };
}
