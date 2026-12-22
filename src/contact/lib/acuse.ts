/**
 * Puro · REQ-11246 (PO, 11-12-2026: «si armalo», tras ver que el lead del formulario del 8 dic nadie lo contestó).
 * Acuse al viajero que manda /contacto o /asesores, como lo hacen los referentes: «recibimos tu mensaje» y el botón
 * para seguir por WhatsApp con Mila. REEMPLAZA en parte a REQ-248 («nunca se escribe al viajero»).
 *
 * Anti-abuso (por eso REQ-248 no escribía al viajero): el acuse es TEXTO FIJO. No repite nada de lo que escribió la
 * persona (ni nombre, ni mensaje, ni destino), así nadie puede usar el formulario para mandar su texto o sus enlaces a
 * un tercero. El texto prellenado de WhatsApp también es fijo (solo cambia por el tema, que es una lista cerrada).
 */
import { esc, kit, renderShell, whatsappUrl, UI } from "@/notifications/lib/email-layout";
import { BRAND as B } from "@/notifications/lib/brand";
import { firmaMila } from "@/notifications/lib/remitente-mila";
import type { InboundMessage } from "../schemas/message";
import { etiquetaLead } from "./seguimiento";

// REQ-11246: interruptor en código (el Worker está en el tope de 128 variables). Regreso: false.
export const ACUSE_CONTACTO_ON = true;

const COPY = {
  es: {
    subject: "Travel Puzzle / Recibimos tu mensaje",
    title: "Recibimos tu mensaje",
    // REQ-11689: lo escribe Mila (sale de comercial@ con su firma) y ya no promete «no te volveremos a escribir»: puede salir
    // un solo recordatorio (REQ-11691).
    lead: "Gracias por escribirnos. Soy Mila, la asistente de viajes con inteligencia artificial de Travel Puzzle. Si quieres una respuesta más rápida, escríbeme por WhatsApp: te contesto a cualquier hora y puedo revisar viajes, fechas y precios contigo.",
    reply: "Si prefieres el correo, responde a este mensaje.",
    wa: "Seguir por WhatsApp con Mila",
    note: "Recibiste este correo porque alguien usó esta dirección en el formulario de travelpuzzle.com.mx. Si no fuiste tú, ignóralo.",
  },
  en: {
    subject: "Travel Puzzle / We received your message",
    title: "We received your message",
    lead: "Thanks for writing to us. I'm Mila, Travel Puzzle's AI travel assistant. For a faster answer, message me on WhatsApp: I reply at any time and can check trips, dates and prices with you.",
    reply: "If you prefer email, just reply to this message.",
    wa: "Continue on WhatsApp with Mila",
    note: "You received this email because someone used this address on the travelpuzzle.com.mx form. If it wasn't you, ignore it.",
  },
};

// REQ-11246: texto prellenado fijo; el tema viene de una lista cerrada, nunca de lo que escribió la persona.
export function prefillAcuse(m: InboundMessage, lang: string): string {
  const es = lang === "es";
  if (m.kind === "asesor") return es ? "Hola Mila, les escribí en el sitio y quiero ayuda para armar un viaje." : "Hi Mila, I wrote on the website and I'd like help planning a trip.";
  const tema = {
    viaje: es ? "quiero armar un viaje" : "I want to plan a trip",
    reserva: es ? "tengo una reserva" : "I have a booking",
    otro: es ? "tengo una pregunta" : "I have a question",
  }[m.topic];
  return es ? `Hola Mila, les escribí en el sitio: ${tema}.` : `Hi Mila, I wrote on the website: ${tema}.`;
}

export interface CopiaCorreoMila { subject: string; title: string; lead: string; reply: string; wa: string; note: string }

/** REQ-11689, REQ-11691: cuerpo común de los correos de Mila al viajero (acuse y recordatorio), con su firma. */
// REQ-11689
export function correoMila(lang: "es" | "en", c: CopiaCorreoMila, wa: string | null, logoUrl: string): { subject: string; html: string; text: string } {
  const { N9 } = UI;
  const { primary } = kit();
  const firma = firmaMila(lang);
  const body = `<tr><td style="padding:26px 26px 0">
<h1 style="margin:0 0 8px;font-size:24px;line-height:1.2;color:${N9}">${esc(c.title)}</h1>
<p style="font-size:15px;line-height:1.55;color:${N9};margin:0">${esc(c.lead)}</p>
</td></tr>
${wa ? `<tr><td style="padding:22px 26px 0">${primary(wa, c.wa)}</td></tr>` : ""}
<tr><td style="padding:18px 26px 0"><p style="font-size:14px;color:${N9};margin:0">${esc(c.reply)}</p>
<p style="font-size:12px;color:${B.muted};margin:14px 0 0">${esc(c.note)}</p>
<p style="font-size:14px;line-height:1.5;color:${N9};margin:16px 0 0">${firma.split("\n").map(esc).join("<br>")}</p></td></tr>`;
  const html = renderShell({ lang, subject: c.subject, preheader: c.lead, logoUrl, labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: "Te armamos tu viaje" }, body });
  // El texto termina con la firma de Mila: así el filtro de INC-039 (prepararCorreoMila) la reconoce y no la duplica.
  const text = [c.title, "", c.lead, ...(wa ? ["", `${c.wa}: ${wa}`] : []), "", c.reply, "", c.note, "", firma].join("\n");
  return { subject: c.subject, html, text };
}

/** Enlace de WhatsApp con el prellenado fijo y, si hay, el código oculto del lead (REQ-11690). */
// REQ-11690
export function waLead(m: InboundMessage, lang: "es" | "en", whatsapp: string | undefined, codigo?: string): string | null {
  return whatsappUrl(whatsapp, prefillAcuse(m, lang) + (codigo ? etiquetaLead(codigo) : ""));
}

// REQ-11246, REQ-11689
export function buildAcuseEmail(m: InboundMessage, o: { whatsapp?: string; logoUrl: string; codigo?: string }): { subject: string; html: string; text: string } {
  const lang = m.language === "es" ? "es" : "en";
  return correoMila(lang, COPY[lang], waLead(m, lang, o.whatsapp, o.codigo), o.logoUrl);
}
