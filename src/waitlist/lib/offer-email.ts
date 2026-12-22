/**
 * REQ-11409 (REQ-11165, PR 4 de 4) · Correo «Se liberó un lugar»: al primero de la lista que cabe, con el enlace para
 * reservar válido 2 horas y el de «ya no me interesa». Puro: la fecha de vencimiento se formatea con zona y idioma fijos
 * (hora del centro de México, INC-001: nada depende del reloj o del idioma del servidor).
 */
import { botonMila, esc, renderShell, UI } from "@/notifications/lib/email-layout"; // REQ-11178
import type { SupportedLanguage } from "@/types";

export interface OfferEmailData {
  to: string; nombre: string; titulo: string; fecha: string; hora: string | null; personas: number; idioma: SupportedLanguage;
  expiresAt: string; reservarUrl: string; bajaUrl: string; logoUrl: string;
  /** Origen del sitio para el pie legal del marco (renderShell lo pone, REQ-11386). */
  siteUrl: string;
  /** REQ-11178 REQ-11389: WhatsApp del sitio (WHATSAPP_NUMBER) para el botón de Mila; sin él, no sale. */
  whatsapp?: string | null;
}

// REQ-11673: textos del aviso en los 6 idiomas del sitio (es y en quedan igual que antes).
const INTL: Record<SupportedLanguage, string> = { es: "es-MX", en: "en-US", pt: "pt-BR", fr: "fr-FR", de: "de-DE", it: "it-IT" };
const T: Record<SupportedLanguage, {
  zona: string; subject: (t: string) => string; saludo: (n: string) => string; p1: (n: number, t: string, c: string) => string;
  p2: (l: string) => string; cta: string; baja: string; quiero: (t: string, f: string) => string; slogan: string;
}> = {
  es: { zona: "hora del centro de México", subject: (t) => `Se liberó un lugar: ${t}`, saludo: (n) => `Hola, ${n}:`,
    p1: (n, t, c) => `Se liberó lugar para ${n} ${n === 1 ? "persona" : "personas"} en ${t}, el ${c}. Eras la siguiente persona en la lista de espera.`,
    p2: (l) => `Este enlace es tuyo por 2 horas, hasta el ${l}. Después, el lugar pasa a la siguiente persona de la lista. El lugar se confirma al reservar.`,
    cta: "Reservar ahora", baja: "¿Ya no te interesa? Sácame de la lista", quiero: (t, f) => `se liberó un lugar en ${t} (${f}) y quiero apartarlo`, slogan: "Te armamos tu viaje" },
  en: { zona: "Mexico City time", subject: (t) => `A spot opened up: ${t}`, saludo: (n) => `Hi ${n},`,
    p1: (n, t, c) => `A spot opened up for ${n} ${n === 1 ? "person" : "people"} on ${t}, ${c}. You were next on the waitlist.`,
    p2: (l) => `This link is yours for 2 hours, until ${l}. After that, the spot goes to the next person on the list. Availability is confirmed when you book.`,
    cta: "Book now", baja: "No longer interested? Take me off the list", quiero: (t, f) => `a spot opened up on ${t} (${f}) and I'd like to book it`, slogan: "We build your trip" },
  pt: { zona: "horário da Cidade do México", subject: (t) => `Abriu uma vaga: ${t}`, saludo: (n) => `Olá, ${n}:`,
    p1: (n, t, c) => `Abriu vaga para ${n} ${n === 1 ? "pessoa" : "pessoas"} em ${t}, ${c}. Você era a próxima pessoa na lista de espera.`,
    p2: (l) => `Este link é seu por 2 horas, até ${l}. Depois, a vaga passa para a próxima pessoa da lista. A vaga é confirmada ao reservar.`,
    cta: "Reservar agora", baja: "Não tem mais interesse? Me tire da lista", quiero: (t, f) => `abriu uma vaga em ${t} (${f}) e quero reservá-la`, slogan: "Montamos a sua viagem" },
  fr: { zona: "heure de Mexico", subject: (t) => `Une place s'est libérée : ${t}`, saludo: (n) => `Bonjour ${n},`,
    p1: (n, t, c) => `Une place s'est libérée pour ${n} ${n === 1 ? "personne" : "personnes"} pour ${t}, le ${c}. Vous étiez la prochaine personne sur la liste d'attente.`,
    p2: (l) => `Ce lien est à vous pendant 2 heures, jusqu'au ${l}. Ensuite, la place passe à la personne suivante sur la liste. La place est confirmée au moment de réserver.`,
    cta: "Réserver maintenant", baja: "Plus intéressé ? Retirez-moi de la liste", quiero: (t, f) => `une place s'est libérée pour ${t} (${f}) et je veux la réserver`, slogan: "Nous construisons votre voyage" },
  de: { zona: "Uhrzeit Mexiko-Stadt", subject: (t) => `Ein Platz ist frei geworden: ${t}`, saludo: (n) => `Hallo ${n},`,
    p1: (n, t, c) => `Für ${t} am ${c} ist ein Platz für ${n} ${n === 1 ? "Person" : "Personen"} frei geworden. Du warst als Nächstes auf der Warteliste.`,
    p2: (l) => `Dieser Link gilt 2 Stunden für dich, bis ${l}. Danach geht der Platz an die nächste Person auf der Liste. Der Platz wird bei der Buchung bestätigt.`,
    cta: "Jetzt buchen", baja: "Kein Interesse mehr? Nimm mich von der Liste", quiero: (t, f) => `für ${t} (${f}) ist ein Platz frei geworden und ich möchte ihn buchen`, slogan: "Wir planen deine Reise" },
  it: { zona: "ora di Città del Messico", subject: (t) => `Si è liberato un posto: ${t}`, saludo: (n) => `Ciao ${n},`,
    p1: (n, t, c) => `Si è liberato un posto per ${n} ${n === 1 ? "persona" : "persone"} per ${t}, ${c}. Eri la prossima persona in lista d'attesa.`,
    p2: (l) => `Questo link è tuo per 2 ore, fino a ${l}. Dopo, il posto passa alla persona successiva della lista. Il posto si conferma al momento della prenotazione.`,
    cta: "Prenota ora", baja: "Non ti interessa più? Toglimi dalla lista", quiero: (t, f) => `si è liberato un posto per ${t} (${f}) e voglio prenotarlo`, slogan: "Costruiamo il tuo viaggio" },
};
const t = (idioma: string) => T[idioma as SupportedLanguage] ?? T.es;

/** «13 de diciembre, 4:30 p. m. (hora del centro de México)» / «December 13, 4:30 PM (Mexico City time)». */
// REQ-11409 REQ-11673
export function vence(iso: string, idioma: SupportedLanguage): string {
  const f = new Intl.DateTimeFormat(INTL[idioma] ?? INTL.es, { timeZone: "America/Mexico_City", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
  return `${f} (${t(idioma).zona})`;
}

const fechaLarga = (ymd: string, idioma: SupportedLanguage) =>
  new Intl.DateTimeFormat(INTL[idioma] ?? INTL.es, { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${ymd}T12:00:00Z`));

// REQ-11409
export function buildOfferEmail(d: OfferEmailData) {
  const x = t(d.idioma); // REQ-11673
  const cuando = `${fechaLarga(d.fecha, d.idioma)}${d.hora ? `, ${d.hora}` : ""}`;
  const limite = vence(d.expiresAt, d.idioma);
  const subject = x.subject(d.titulo);
  const saludo = x.saludo(d.nombre);
  const p1 = x.p1(d.personas, d.titulo, cuando);
  const p2 = x.p2(limite);
  const cta = x.cta;
  const baja = x.baja;
  // REQ-11178 REQ-11389: la lista de espera no tiene folio: el mensaje lleva el viaje y la fecha.
  const mila = botonMila({ whatsapp: d.whatsapp, lang: d.idioma, quiero: x.quiero(d.titulo, d.fecha) });
  const body = `<tr><td style="padding:26px">
<h1 style="margin:0 0 12px;font-size:22px;color:${UI.N9}">${esc(subject)}</h1>
<p style="font-size:15px;line-height:1.55;color:${UI.N9};margin:0 0 12px">${esc(saludo)}</p>
<p style="font-size:15px;line-height:1.55;color:${UI.N9};margin:0 0 12px">${esc(p1)}</p>
<p style="font-size:15px;line-height:1.55;color:${UI.N9};margin:0 0 20px">${esc(p2)}</p>
<p style="margin:0 0 20px"><a href="${esc(d.reservarUrl)}" style="display:inline-block;background:#C12909;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;padding:14px 22px;border-radius:12px">${esc(cta)}</a></p>
<p style="font-size:13px;line-height:1.5;margin:0"><a href="${esc(d.bajaUrl)}" style="color:#008DFF">${esc(baja)}</a></p>
</td></tr>
${mila.html}`;
  const html = renderShell({
    lang: d.idioma, subject, preheader: p2, logoUrl: d.logoUrl, siteUrl: d.siteUrl,
    labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle", slogan: x.slogan },
    body,
  });
  const text = [saludo, "", p1, "", p2, "", `${cta}: ${d.reservarUrl}`, "", `${baja}: ${d.bajaUrl}`, ...(mila.text ? ["", mila.text] : [])].join("\n");
  return { to: d.to, subject, html, text };
}
