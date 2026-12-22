/**
 * Puro · REQ-11691 (plan firmado por Adri el 20-12-2026; frente #1560). El ÚNICO recordatorio de Mila a quien mandó el
 * formulario y en 48 h no abrió el WhatsApp. Mismo camino que el acuse: sale de comercial@ con la firma de Mila y el botón
 * a WhatsApp con el prellenado fijo y el código oculto. Texto fijo: no repite nada de lo que escribió la persona.
 */
import type { CopiaCorreoMila } from "./acuse";
import { correoMila, prefillAcuse } from "./acuse";
import { whatsappUrl } from "@/notifications/lib/email-layout";
import { etiquetaLead } from "./seguimiento";
import type { InboundMessage } from "../schemas/message";

const COPY: Record<"es" | "en", CopiaCorreoMila> = {
  es: {
    subject: "Travel Puzzle / ¿Seguimos con tu viaje?",
    title: "¿Seguimos con tu viaje?",
    lead: "Hace un par de días nos escribiste en travelpuzzle.com.mx. Sigo aquí para ayudarte: escríbeme por WhatsApp y revisamos juntos viajes, fechas y precios.",
    reply: "Es el único recordatorio que te enviaremos. Si prefieres el correo, responde a este mensaje.",
    wa: "Seguir por WhatsApp con Mila",
    note: "Recibiste este correo porque alguien usó esta dirección en el formulario de travelpuzzle.com.mx. Si no fuiste tú, ignóralo.",
  },
  en: {
    subject: "Travel Puzzle / Shall we continue with your trip?",
    title: "Shall we continue with your trip?",
    lead: "A couple of days ago you wrote to us on travelpuzzle.com.mx. I'm still here to help: message me on WhatsApp and we'll go over trips, dates and prices together.",
    reply: "This is the only reminder we'll send. If you prefer email, just reply to this message.",
    wa: "Continue on WhatsApp with Mila",
    note: "You received this email because someone used this address on the travelpuzzle.com.mx form. If it wasn't you, ignore it.",
  },
};

/** Lo guardado de la fila: solo idioma, tipo y tema (nunca lo que escribió). */
export interface LeadGuardado { idioma: "es" | "en"; tipo: "contacto" | "asesor"; tema: "viaje" | "reserva" | "otro" | null }

// REQ-11691: el prellenado sale de la lista cerrada del acuse (tipo y tema), igual que en el primer correo.
function prefill(l: LeadGuardado): string {
  const m = (l.tipo === "asesor" ? { kind: "asesor" } : { kind: "contacto", topic: l.tema ?? "otro" }) as InboundMessage;
  return prefillAcuse(m, l.idioma);
}

// REQ-11691
export function buildRecordatorioEmail(l: LeadGuardado, o: { whatsapp?: string; logoUrl: string; codigo: string }): { subject: string; html: string; text: string } {
  const wa = whatsappUrl(o.whatsapp, prefill(l) + etiquetaLead(o.codigo));
  return correoMila(l.idioma, COPY[l.idioma], wa, o.logoUrl);
}
