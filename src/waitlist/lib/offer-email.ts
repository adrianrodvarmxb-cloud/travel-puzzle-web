/**
 * REQ-11409 (REQ-11165, PR 4 de 4) · Correo «Se liberó un lugar»: al primero de la lista que cabe, con el enlace para
 * reservar válido 2 horas y el de «ya no me interesa». Puro: la fecha de vencimiento se formatea con zona y idioma fijos
 * (hora del centro de México, INC-001: nada depende del reloj o del idioma del servidor).
 */
import { botonMila, esc, renderShell, UI } from "@/notifications/lib/email-layout"; // REQ-11178

export interface OfferEmailData {
  to: string; nombre: string; titulo: string; fecha: string; hora: string | null; personas: number; idioma: "es" | "en";
  expiresAt: string; reservarUrl: string; bajaUrl: string; logoUrl: string;
  /** Origen del sitio para el pie legal del marco (renderShell lo pone, REQ-11386). */
  siteUrl: string;
  /** REQ-11178 REQ-11389: WhatsApp del sitio (WHATSAPP_NUMBER) para el botón de Mila; sin él, no sale. */
  whatsapp?: string | null;
}

/** «13 de diciembre, 4:30 p. m. (hora del centro de México)» / «December 13, 4:30 PM (Mexico City time)». */
// REQ-11409
export function vence(iso: string, idioma: "es" | "en"): string {
  const d = new Date(iso);
  const f = new Intl.DateTimeFormat(idioma === "en" ? "en-US" : "es-MX", { timeZone: "America/Mexico_City", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(d);
  return idioma === "en" ? `${f} (Mexico City time)` : `${f} (hora del centro de México)`;
}

const fechaLarga = (ymd: string, idioma: "es" | "en") =>
  new Intl.DateTimeFormat(idioma === "en" ? "en-US" : "es-MX", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${ymd}T12:00:00Z`));

// REQ-11409
export function buildOfferEmail(d: OfferEmailData) {
  const en = d.idioma === "en";
  const cuando = `${fechaLarga(d.fecha, d.idioma)}${d.hora ? `, ${d.hora}` : ""}`;
  const limite = vence(d.expiresAt, d.idioma);
  const subject = en ? `A spot opened up: ${d.titulo}` : `Se liberó un lugar: ${d.titulo}`;
  const saludo = en ? `Hi ${d.nombre},` : `Hola, ${d.nombre}:`;
  const p1 = en
    ? `A spot opened up for ${d.personas} ${d.personas === 1 ? "person" : "people"} on ${d.titulo}, ${cuando}. You were next on the waitlist.`
    : `Se liberó lugar para ${d.personas} ${d.personas === 1 ? "persona" : "personas"} en ${d.titulo}, el ${cuando}. Eras la siguiente persona en la lista de espera.`;
  const p2 = en
    ? `This link is yours for 2 hours, until ${limite}. After that, the spot goes to the next person on the list. Availability is confirmed when you book.`
    : `Este enlace es tuyo por 2 horas, hasta el ${limite}. Después, el lugar pasa a la siguiente persona de la lista. El lugar se confirma al reservar.`;
  const cta = en ? "Book now" : "Reservar ahora";
  const baja = en ? "No longer interested? Take me off the list" : "¿Ya no te interesa? Sácame de la lista";
  // REQ-11178 REQ-11389: la lista de espera no tiene folio: el mensaje lleva el viaje y la fecha.
  const mila = botonMila({ whatsapp: d.whatsapp, lang: d.idioma, quiero: en ? `a spot opened up on ${d.titulo} (${d.fecha}) and I'd like to book it` : `se liberó un lugar en ${d.titulo} (${d.fecha}) y quiero apartarlo` });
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
    labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle", slogan: en ? "We build your trip" : "Te armamos tu viaje" },
    body,
  });
  const text = [saludo, "", p1, "", p2, "", `${cta}: ${d.reservarUrl}`, "", `${baja}: ${d.bajaUrl}`, ...(mila.text ? ["", mila.text] : [])].join("\n");
  return { to: d.to, subject, html, text };
}
