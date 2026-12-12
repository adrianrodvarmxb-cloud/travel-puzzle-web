/**
 * REQ-248: orquesta el envío del formulario. Recibe sus dependencias por parámetro (DIP); no importa Resend.
 * Un correo al buzón del equipo, con reply-to del viajero. No se guarda nada en la base (sin migración).
 * REQ-11246 (reemplaza el «nunca se escribe al viajero» de REQ-248): tras avisar al equipo, un acuse de texto fijo al
 * viajero con el botón de WhatsApp con Mila; no repite nada de lo que escribió, y si falla no tumba el envío.
 */
import { spamReason, type InboundMessage } from "./schemas/message";
import { buildContactEmail } from "./lib/email";
import { buildAcuseEmail } from "./lib/acuse";

export interface ContactDeps {
  enabled: boolean;
  teamInbox: string;
  send: (mail: { to: string; replyTo: string; subject: string; html: string; text: string }) => Promise<string>;
  log: (line: string) => void;
  /** REQ-11246: si viene, se manda el acuse al viajero (número de WhatsApp de Mila y logo del correo). */
  acuse?: { whatsapp?: string; logoUrl: string };
}

export type ContactResult = { ok: true } | { ok: false; error: "no-disponible" | "envio" };

export async function submitContact(m: InboundMessage, d: ContactDeps): Promise<ContactResult> {
  if (!d.enabled || !d.teamInbox) return { ok: false, error: "no-disponible" };
  const spam = spamReason(m);
  if (spam) {
    d.log(`[${m.kind}] descartado (${spam})`);
    return { ok: true };
  }
  try {
    await d.send({ to: d.teamInbox, replyTo: m.email, ...buildContactEmail(m) });
  } catch (e) {
    d.log(`[contacto] no se envió: ${(e as Error).message}`);
    return { ok: false, error: "envio" };
  }
  // REQ-11246: el acuse va después del aviso al equipo; si falla, el mensaje ya llegó y la persona ve «enviado».
  if (d.acuse) {
    try {
      await d.send({ to: m.email, replyTo: d.teamInbox, ...buildAcuseEmail(m, d.acuse) });
    } catch (e) {
      d.log(`[contacto] acuse no enviado: ${(e as Error).message}`);
    }
  }
  return { ok: true };
}
