/**
 * REQ-11343 · Correo al cliente cuando Tangol confirma la cancelación pedida desde el sitio. Puro.
 * No promete plazos de reembolso: el dinero sale solo cuando el proveedor lo devuelve (regla del PO, 11-12-2026).
 * REQ-11403: Tangol solo se cancela desde el sitio dentro del plazo sin cargo (`tangolCancelWindow`): reembolso total en pesos.
 * Nunca neto, comisión ni contactos del operador (REQ-1543).
 */
import { botonMila, esc, renderShell, UI } from "@/notifications/lib/email-layout"; // REQ-11178
import { reembolsoTotal } from "@/payments/lib/reembolso-total"; // REQ-11403

export interface CancelEmailInput {
  ref: string;
  bookingConfirmation: string;
  tripTitle: string;
  date: string;
  firstName: string;
  language: string | null;
  logoUrl: string;
  /** REQ-11178 REQ-11389: WhatsApp del sitio (WHATSAPP_NUMBER) para el botón de Mila; sin él, no sale. */
  whatsapp?: string | null;
}

const T = {
  es: {
    subject: (r: string) => `Tu reserva ${r} quedó cancelada`,
    hola: (n: string) => (n ? `Hola ${n}:` : "Hola:"),
    linea: (t: string, d: string, c: string) => `Cancelamos tu reserva de «${t}» del ${d} (número de confirmación ${c}). El operador ya la dio de baja.`,
    reembolso: reembolsoTotal("cancelada", "es"), // REQ-11403
    dudas: "Si no pediste esta cancelación o tienes dudas, responde a este correo o escríbele a Mila por WhatsApp.",
    footer: "Travel Puzzle · Te armamos tu viaje",
  },
  en: {
    subject: (r: string) => `Your booking ${r} has been canceled`,
    hola: (n: string) => (n ? `Hi ${n},` : "Hi,"),
    linea: (t: string, d: string, c: string) => `We canceled your booking for "${t}" on ${d} (confirmation number ${c}). The operator has already removed it.`,
    reembolso: reembolsoTotal("cancelada", "en"), // REQ-11403
    dudas: "If you did not request this cancellation or have any questions, reply to this email or message Mila on WhatsApp.",
    footer: "Travel Puzzle · We put your trip together",
  },
} as const;

// REQ-11343
export function correoCancelacionTangol(i: CancelEmailInput): { subject: string; html: string; text: string } {
  const lang = /^en/i.test(i.language ?? "") ? "en" : "es";
  const t = T[lang];
  const subject = t.subject(i.ref);
  const parrafos = [t.hola(i.firstName.trim()), t.linea(i.tripTitle, i.date, i.bookingConfirmation), t.reembolso, t.dudas];
  // REQ-11178 REQ-11389
  const mila = botonMila({ whatsapp: i.whatsapp, lang, folio: i.ref, viaje: i.tripTitle, quiero: lang === "en" ? "I have a question about the cancellation" : "tengo una duda sobre la cancelación" });
  const body = `<tr><td style="padding:26px">
<h1 style="margin:0 0 10px;font-size:22px;color:${UI.N9}">${esc(subject)}</h1>
${parrafos.map((p) => `<p style="font-size:15px;line-height:1.55;color:${UI.N9};margin:0 0 12px">${esc(p)}</p>`).join("\n")}
</td></tr>
${mila.html}`;
  const html = renderShell({
    lang,
    subject,
    preheader: parrafos[1],
    logoUrl: i.logoUrl,
    labels: { myBooking: "", help: "", follow: "", footer: t.footer, slogan: lang === "en" ? "We put your trip together" : "Te armamos tu viaje" },
    body,
  });
  return { subject, html, text: [...parrafos, ...(mila.text ? [mila.text] : [])].join("\n\n") };
}
