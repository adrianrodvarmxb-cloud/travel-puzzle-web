/**
 * REQ-11362 (frente #1206; auditoría con API, «Cambios del proveedor»; referente 24): vigilancia diaria de las
 * reservas de Tangol confirmadas de los próximos 14 días con `GetBookingDetails` (solo lectura). Si Tangol la marca
 * cancelada o cambió la fecha, se avisa al PO y al cliente. Puro: decide si hay cambio, arma el aviso al PO y el
 * correo al cliente. Nada de aquí cancela, cobra ni reembolsa: eso lo decide el equipo (REQ-11213).
 */
import { botonMila, esc, renderShell, UI } from "@/notifications/lib/email-layout"; // REQ-11178
import { BRAND as B } from "@/notifications/lib/brand";
import { fechaLarga } from "@/tangol/lib/voucher";

export const DIAS_VIGILANCIA = 14;

export interface ReservaVigilada {
  ref: string;
  /** AAAA-MM-DD reservada. */
  fecha: string;
  confirmacion: string | null;
  /** REQ-12533: nombre del proveedor para el aviso al PO; sin él, Tangol. */
  proveedor?: string;
}

export interface DetalleRemoto {
  status: "confirmed" | "canceled" | "unknown";
  travelDate: string | null;
}

export type Cambio = { tipo: "cancelada" } | { tipo: "fecha"; nueva: string };

/** Una vez al día: la vuelta del cron de las 14:00 UTC (8:00 en CDMX). */
// REQ-11362
export function esHoraDeVigilancia(now: Date): boolean {
  return now.getUTCHours() === 14 && now.getUTCMinutes() < 5;
}

/** ¿La reserva cae entre hoy y los próximos 14 días? */
// REQ-11362
export function enVentanaDeVigilancia(fecha: string, now: Date): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha.trim());
  if (!m) return false;
  const d = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const hoy = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return d >= hoy && d <= hoy + DIAS_VIGILANCIA * 86_400_000;
}

/** Cambio que reporta Tangol; null si sigue igual o la respuesta no se entiende (nunca se adivina). */
// REQ-11362
export function cambioDeReserva(local: ReservaVigilada, remoto: DetalleRemoto): Cambio | null {
  if (remoto.status === "canceled") return { tipo: "cancelada" };
  if (remoto.status !== "confirmed") return null;
  const nueva = /^(\d{4}-\d{2}-\d{2})/.exec((remoto.travelDate ?? "").trim())?.[1] ?? null;
  if (nueva && nueva !== local.fecha.trim().slice(0, 10)) return { tipo: "fecha", nueva };
  return null;
}

/** Clave para avisar una sola vez del mismo cambio. */
// REQ-11362
export const claveCambio = (c: Cambio) => (c.tipo === "cancelada" ? "viaje_vigilancia_cancelada" : `viaje_vigilancia_fecha_${c.nueva}`);

/** Aviso interno al PO. */
// REQ-11362
export function avisoCambioPO(r: ReservaVigilada & { tourTitle: string }, c: Cambio, adminUrl: string): { subject: string; text: string } {
  const quien = r.proveedor ?? "Tangol"; // REQ-12533
  const que = c.tipo === "cancelada" ? `${quien} la marca CANCELADA` : `${quien} cambió la fecha: ${r.fecha} → ${c.nueva}`;
  const subject = `Cambio del proveedor ${r.ref} · ${que}`;
  const text = [
    `Folio: ${r.ref}`, `Tour: ${r.tourTitle}`, `Confirmación de ${quien}: ${r.confirmacion ?? "—"}`, `Fecha reservada: ${r.fecha}`, `Qué cambió: ${que}`, "",
    "Al cliente ya le llegó un correo de aviso. Falta decidir con él otra fecha o la devolución según la política (nada se reembolsa solo).", "",
    `Panel: ${adminUrl}`,
  ].join("\n");
  return { subject, text };
}

const T = {
  es: {
    subject: (r: string) => `Travel Puzzle / Cambio en tu reserva · ${r}`,
    hero: { cancelada: "El operador canceló tu tour", fecha: "El operador cambió la fecha de tu tour" },
    lead: {
      cancelada: (n: string, t: string, f: string) => `Hola ${n}: el operador nos informa que canceló ${t} del ${f}.`,
      fecha: (n: string, t: string, f: string, nueva: string) => `Hola ${n}: el operador nos informa que ${t} pasó del ${f} al ${nueva}.`,
    },
    next: "Nuestro equipo ya lo está revisando y te escribe para ofrecerte otra fecha u otra opción, o gestionar la devolución según la política de tu reserva.",
    // LEGACY (antes de REQ-11178): enlace «Escríbenos por WhatsApp» con «Hola Travel Puzzle, recibí el aviso de cambio…».
    wa: "Escríbenos por WhatsApp", waText: (r: string) => `Hola Travel Puzzle, recibí el aviso de cambio de mi reserva ${r}.`,
    quiero: "recibí el aviso de cambio y quiero ver mis opciones", // REQ-11178
    ref: "Folio", labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: "Te armamos tu viaje" },
  },
  en: {
    subject: (r: string) => `Travel Puzzle / Change to your booking · ${r}`,
    hero: { cancelada: "The operator cancelled your tour", fecha: "The operator changed your tour date" },
    lead: {
      cancelada: (n: string, t: string, f: string) => `Hi ${n}, the operator has informed us that ${t} on ${f} was cancelled.`,
      fecha: (n: string, t: string, f: string, nueva: string) => `Hi ${n}, the operator has informed us that ${t} moved from ${f} to ${nueva}.`,
    },
    next: "Our team is already reviewing it and will write to you to offer another date or option, or to handle the refund under your booking's policy.",
    wa: "Message us on WhatsApp", waText: (r: string) => `Hi Travel Puzzle, I received the change notice for my booking ${r}.`,
    quiero: "I received the change notice and I'd like to see my options", // REQ-11178
    ref: "Reference", labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: "We build your trip" },
  },
  // REQ-11539 (wa/waText: LEGACY, sin uso)
  pt: {
    subject: (r: string) => `Travel Puzzle / Alteração na sua reserva · ${r}`,
    hero: { cancelada: "O operador cancelou seu tour", fecha: "O operador mudou a data do seu tour" },
    lead: {
      cancelada: (n: string, t: string, f: string) => `Olá ${n}, o operador nos informou que cancelou ${t} do dia ${f}.`,
      fecha: (n: string, t: string, f: string, nueva: string) => `Olá ${n}, o operador nos informou que ${t} passou de ${f} para ${nueva}.`,
    },
    next: "Nossa equipe já está verificando e vai escrever para oferecer outra data ou outra opção, ou cuidar do reembolso conforme a política da sua reserva.",
    wa: "", waText: (r: string) => r,
    quiero: "recebi o aviso de alteração e quero ver minhas opções",
    ref: "Referência", labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: "Montamos sua viagem" },
  },
  fr: {
    subject: (r: string) => `Travel Puzzle / Modification de votre réservation · ${r}`,
    hero: { cancelada: "L'opérateur a annulé votre visite", fecha: "L'opérateur a changé la date de votre visite" },
    lead: {
      cancelada: (n: string, t: string, f: string) => `Bonjour ${n}, l'opérateur nous informe qu'il a annulé ${t} du ${f}.`,
      fecha: (n: string, t: string, f: string, nueva: string) => `Bonjour ${n}, l'opérateur nous informe que ${t} passe du ${f} au ${nueva}.`,
    },
    next: "Notre équipe s'en occupe déjà et vous écrira pour vous proposer une autre date ou une autre option, ou gérer le remboursement selon la politique de votre réservation.",
    wa: "", waText: (r: string) => r,
    quiero: "j'ai reçu l'avis de modification et je veux voir mes options",
    ref: "Référence", labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: "Nous construisons votre voyage" },
  },
  de: {
    subject: (r: string) => `Travel Puzzle / Änderung Ihrer Buchung · ${r}`,
    hero: { cancelada: "Der Veranstalter hat Ihre Tour abgesagt", fecha: "Der Veranstalter hat das Datum Ihrer Tour geändert" },
    lead: {
      cancelada: (n: string, t: string, f: string) => `Hallo ${n}, der Veranstalter hat uns mitgeteilt, dass ${t} am ${f} abgesagt wurde.`,
      fecha: (n: string, t: string, f: string, nueva: string) => `Hallo ${n}, der Veranstalter hat uns mitgeteilt, dass ${t} vom ${f} auf den ${nueva} verlegt wurde.`,
    },
    next: "Unser Team prüft es bereits und schreibt Ihnen, um ein anderes Datum oder eine andere Option anzubieten oder die Erstattung gemäß den Bedingungen Ihrer Buchung abzuwickeln.",
    wa: "", waText: (r: string) => r,
    quiero: "ich habe die Änderungsmitteilung erhalten und möchte meine Optionen sehen",
    ref: "Referenz", labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: "Wir planen Ihre Reise" },
  },
  it: {
    subject: (r: string) => `Travel Puzzle / Modifica alla tua prenotazione · ${r}`,
    hero: { cancelada: "L'operatore ha cancellato il tuo tour", fecha: "L'operatore ha cambiato la data del tuo tour" },
    lead: {
      cancelada: (n: string, t: string, f: string) => `Ciao ${n}, l'operatore ci informa di aver cancellato ${t} del ${f}.`,
      fecha: (n: string, t: string, f: string, nueva: string) => `Ciao ${n}, l'operatore ci informa che ${t} è passato dal ${f} al ${nueva}.`,
    },
    next: "Il nostro team lo sta già verificando e ti scriverà per offrirti un'altra data o un'altra opzione, o per gestire il rimborso secondo la politica della tua prenotazione.",
    wa: "", waText: (r: string) => r,
    quiero: "ho ricevuto l'avviso di modifica e voglio vedere le mie opzioni",
    ref: "Riferimento", labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: "Costruiamo il tuo viaggio" },
  },
} as const;

/** Correo al cliente con el cambio. */
// REQ-11362
export function correoCambioCliente(r: ReservaVigilada & { tourTitle: string; firstName: string; lang: "es" | "en" | "pt" | "fr" | "de" | "it" /* REQ-11539 */; logoUrl: string; whatsapp?: string }, c: Cambio) {
  const t = T[r.lang];
  const f = fechaLarga(r.fecha, r.lang);
  const lead = c.tipo === "cancelada" ? t.lead.cancelada(r.firstName, r.tourTitle, f) : t.lead.fecha(r.firstName, r.tourTitle, f, fechaLarga(c.nueva, r.lang));
  const subject = t.subject(r.ref);
  // REQ-11178 REQ-11389: el botón verde de Mila con el folio en lugar del enlace suelto.
  const mila = botonMila({ whatsapp: r.whatsapp, lang: r.lang, folio: r.ref, viaje: r.tourTitle, quiero: t.quiero });
  const body = `<tr><td style="padding:26px 26px 0">
<h1 style="margin:0 0 8px;font-size:24px;line-height:1.2;color:${UI.N9}">${esc(t.hero[c.tipo])}</h1>
<p style="font-size:15px;line-height:1.55;color:${UI.N9};margin:0">${esc(lead)}</p>
<p style="font-size:15px;line-height:1.55;color:${UI.N9};margin:12px 0 0">${esc(t.next)}</p>
<p style="font-size:13px;color:${B.muted};margin:12px 0 0">${esc(t.ref)}: ${esc(r.ref)}</p>
</td></tr>
${mila.html}`;
  const html = renderShell({ lang: r.lang, subject, preheader: lead, logoUrl: r.logoUrl, labels: t.labels, body });
  const text = [subject, "", lead, "", t.next, "", `${t.ref}: ${r.ref}`, ...(mila.text ? ["", mila.text] : [])].join("\n");
  return { subject, html, text };
}
