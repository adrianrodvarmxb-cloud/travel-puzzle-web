/**
 * REQ-11343 · Correo al cliente cuando Tangol confirma la cancelación pedida desde el sitio. Puro.
 * No promete plazos de reembolso: el dinero sale solo cuando el proveedor lo devuelve (regla del PO, 11-12-2026).
 * REQ-11403: Tangol solo se cancela desde el sitio dentro del plazo sin cargo (`tangolCancelWindow`): reembolso total en pesos.
 * Nunca neto, comisión ni contactos del operador (REQ-1543).
 */
import { botonMila, esc, renderShell, UI } from "@/notifications/lib/email-layout"; // REQ-11178
import { reembolsoTotal } from "@/payments/lib/reembolso-total"; // REQ-11403
import { idiomaCompra } from "@/i18n/lib/locales"; // REQ-11537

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
  // REQ-11538
  pt: {
    subject: (r: string) => `Sua reserva ${r} foi cancelada`,
    hola: (n: string) => (n ? `Olá ${n},` : "Olá,"),
    linea: (t: string, d: string, c: string) => `Cancelamos sua reserva de «${t}» do dia ${d} (número de confirmação ${c}). O operador já a cancelou.`,
    reembolso: reembolsoTotal("cancelada", "pt"),
    dudas: "Se você não pediu este cancelamento ou tem dúvidas, responda a este e-mail ou escreva para a Mila no WhatsApp.",
    footer: "Travel Puzzle · Montamos sua viagem",
  },
  fr: {
    subject: (r: string) => `Votre réservation ${r} a été annulée`,
    hola: (n: string) => (n ? `Bonjour ${n},` : "Bonjour,"),
    linea: (t: string, d: string, c: string) => `Nous avons annulé votre réservation « ${t} » du ${d} (numéro de confirmation ${c}). L'opérateur l'a déjà supprimée.`,
    reembolso: reembolsoTotal("cancelada", "fr"),
    dudas: "Si vous n'avez pas demandé cette annulation ou avez des questions, répondez à cet e-mail ou écrivez à Mila sur WhatsApp.",
    footer: "Travel Puzzle · Nous construisons votre voyage",
  },
  de: {
    subject: (r: string) => `Ihre Buchung ${r} wurde storniert`,
    hola: (n: string) => (n ? `Hallo ${n},` : "Hallo,"),
    linea: (t: string, d: string, c: string) => `Wir haben Ihre Buchung „${t}“ am ${d} storniert (Bestätigungsnummer ${c}). Der Veranstalter hat sie bereits ausgetragen.`,
    reembolso: reembolsoTotal("cancelada", "de"),
    dudas: "Wenn Sie diese Stornierung nicht beantragt haben oder Fragen haben, antworten Sie auf diese E-Mail oder schreiben Sie Mila per WhatsApp.",
    footer: "Travel Puzzle · Wir planen Ihre Reise",
  },
  it: {
    subject: (r: string) => `La tua prenotazione ${r} è stata cancellata`,
    hola: (n: string) => (n ? `Ciao ${n},` : "Ciao,"),
    linea: (t: string, d: string, c: string) => `Abbiamo cancellato la tua prenotazione «${t}» del ${d} (numero di conferma ${c}). L'operatore l'ha già annullata.`,
    reembolso: reembolsoTotal("cancelada", "it"),
    dudas: "Se non hai chiesto questa cancellazione o hai dubbi, rispondi a questa e-mail o scrivi a Mila su WhatsApp.",
    footer: "Travel Puzzle · Costruiamo il tuo viaggio",
  },
} as const;

// REQ-11538: «tengo una duda sobre la cancelación» y el lema, en cada idioma.
const DUDA = { es: "tengo una duda sobre la cancelación", en: "I have a question about the cancellation", pt: "tenho uma dúvida sobre o cancelamento", fr: "j'ai une question sur l'annulation", de: "ich habe eine Frage zur Stornierung", it: "ho un dubbio sulla cancellazione" } as const;

// REQ-11343
export function correoCancelacionTangol(i: CancelEmailInput): { subject: string; html: string; text: string } {
  const lang = idiomaCompra(i.language); // REQ-11537
  const t = T[lang];
  const subject = t.subject(i.ref);
  const parrafos = [t.hola(i.firstName.trim()), t.linea(i.tripTitle, i.date, i.bookingConfirmation), t.reembolso, t.dudas];
  // REQ-11178 REQ-11389
  const mila = botonMila({ whatsapp: i.whatsapp, lang, folio: i.ref, viaje: i.tripTitle, quiero: DUDA[lang] });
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
    labels: { myBooking: "", help: "", follow: "", footer: t.footer, slogan: t.footer.slice("Travel Puzzle · ".length) },
    body,
  });
  return { subject, html, text: [...parrafos, ...(mila.text ? [mila.text] : [])].join("\n\n") };
}
