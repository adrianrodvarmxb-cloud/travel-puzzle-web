// Puro · REQ-11421: un boletín promocional del proveedor (HubSpot, Mailchimp, Brevo…) no es una respuesta a nuestro hilo.
// Antes (12-12-2026) los boletines de Destino Colombia entraban por la lectura de Gmail como «respuesta»: cambiaban la etapa
// a «respondió», movían el hilo y le mandaban a Adri un aviso «Respondió …: preguntas de alta» por cada copia.
// Regla: un correo del proveedor que NO responde a un hilo nuestro y trae señales de envío masivo es «boletin».
// Una persona que contesta nuestro hilo sigue siendo respuesta aunque su firma traiga enlaces o List-Unsubscribe.
// Sin red, sin base: los Message-ID conocidos entran por parámetro.
import { idsDeCadena, DOMINIO_HILO } from "./hilo";

export interface CorreoMasivo { de: string; asunto: string; texto: string; encabezados?: Record<string, string> }

/** REQ-11421: plataformas de envío masivo por sus encabezados propios (prefijo en minúsculas). */
const ESP_ENCABEZADOS: [string, RegExp][] = [
  ["hubspot", /^x-(hs-|hubspot)/],
  ["mailchimp", /^x-(mc-|mailchimp|mandrill)/],
  ["sendgrid", /^x-(sg-|sendgrid)/],
  ["mailgun", /^x-mailgun/],
  ["brevo", /^x-(sib-|sendinblue|brevo)/],
  ["mailerlite", /^x-mailerlite/],
  ["campaignmonitor", /^x-(cmail|cm-)/],
  ["salesforce", /^x-(sfmc|exacttarget)/],
  ["klaviyo", /^x-klaviyo/],
];
/** REQ-11421: dominios del Message-ID de plataformas de envío masivo. */
const ESP_MESSAGE_ID: [string, RegExp][] = [
  ["hubspot", /@[^>]*hubspotemail\.net>?$/i],
  ["mailchimp", /@[^>]*(rsgsv\.net|mcsv\.net|mcdlv\.net|mailchimpapp\.net|mandrillapp\.com)>?$/i],
  ["sendgrid", /@[^>]*sendgrid\.net>?$/i],
  ["mailgun", /@[^>]*mailgun\.(org|net)>?$/i],
  ["brevo", /@[^>]*(sendinblue\.com|brevo\.com|smtp-relay\.)/i],
  ["mailerlite", /@[^>]*mailerlite/i],
  ["salesforce", /@[^>]*(exacttarget\.com|sfmc)/i],
];
const ESP_MAILER = /(hubspot|mailchimp|mandrill|sendgrid|mailgun|sendinblue|brevo|mailerlite|campaign monitor|klaviyo|acumbamail|mailjet|constant contact|getresponse|activecampaign|doppler)/i;
/** Remitente de marketing: buzón noreply/newsletter… o subdominio de envío masivo (mail., news., marketing., info.…). */
const REMITENTE_LOCAL = /^(no-?reply|donotreply|do-not-reply|newsletters?|news|marketing|mailing|boletin(es)?|promo(cion(es)?)?|ofertas)([._+-]|@)/i;
const REMITENTE_DOMINIO = /@(mail|mailing|news|newsletter|marketing|email|e|mkt|info|promo|campaign|campaigns|send)\.[a-z0-9-]+\./i;
/** Enlaces de seguimiento típicos (HubSpot /e3t/Ctc/, Mailchimp list-manage, SendGrid, Mailgun…). Solo suman con otra señal. */
const SEGUIMIENTO = /(\/e3t\/Ctc\/|list-manage\.com|\/track\/click|ct\.sendgrid\.net|\/ls\/click\?|email\.mg\.|r\.[a-z0-9-]+\.com\/mk\/|utm_medium=email|\/hs\/manage-preferences|unsubscribe)/i;

const minusculas = (h?: Record<string, string>) => Object.fromEntries(Object.entries(h ?? {}).map(([k, v]) => [k.toLowerCase(), String(v)]));

// REQ-11421: las señales de envío masivo de un correo (vacío = parece de una persona). Un enlace de seguimiento solo,
// sin otra señal, no cuenta: la firma de un vendedor puede traerlo.
export function senalesMasivo(c: CorreoMasivo): string[] {
  const h = minusculas(c.encabezados);
  const s = new Set<string>();
  if (h["list-unsubscribe"]) s.add("list-unsubscribe");
  if (h["list-id"]) s.add("list-id");
  if (["bulk", "list", "junk"].includes((h["precedence"] ?? "").trim().toLowerCase())) s.add("precedence");
  for (const k of Object.keys(h)) for (const [esp, re] of ESP_ENCABEZADOS) if (re.test(k)) s.add(`esp:${esp}`);
  const mid = (h["message-id"] ?? "").trim();
  for (const [esp, re] of ESP_MESSAGE_ID) if (mid && re.test(mid)) s.add(`esp:${esp}`);
  const mailer = `${h["x-mailer"] ?? ""} ${h["x-campaign"] ?? ""}`;
  const m = ESP_MAILER.exec(mailer);
  if (m) s.add(`esp:${m[1].toLowerCase().replace(/\s+/g, "")}`);
  if (REMITENTE_LOCAL.test(c.de) || REMITENTE_DOMINIO.test(c.de)) s.add("remitente");
  if (s.size && SEGUIMIENTO.test(c.texto)) s.add("seguimiento");
  return [...s];
}

// REQ-11421: ¿el correo contesta un hilo nuestro? In-Reply-To o References con un Message-ID propio (@travelpuzzle),
// de la cadena del hilo del proveedor (`hiloId`) o de los ya registrados que se pasan en `conocidos`.
export function respondeANuestroHilo(encabezados: Record<string, string> | undefined, hiloId: string | null | undefined, conocidos: readonly string[] = []): boolean {
  const h = minusculas(encabezados);
  const refs = [...idsDeCadena(h["in-reply-to"]), ...idsDeCadena(h["references"])];
  if (!refs.length) return false;
  const nuestros = new Set([...idsDeCadena(hiloId), ...conocidos.flatMap((x) => idsDeCadena(x))]);
  const propio = new RegExp(`@([a-z0-9-]+\\.)*travelpuzzle\\.com(\\.mx)?>$|@${DOMINIO_HILO.replace(/\./g, "\\.")}>$`, "i");
  return refs.some((r) => nuestros.has(r) || propio.test(r));
}

/** Los Message-ID a los que dice responder el correo (In-Reply-To y References), para buscarlos entre los registrados. */
export function referenciasDe(encabezados?: Record<string, string>): string[] {
  const h = minusculas(encabezados);
  return [...new Set([...idsDeCadena(h["in-reply-to"]), ...idsDeCadena(h["references"])])];
}

// REQ-11421: boletín = trae señales de envío masivo y no contesta un hilo nuestro.
export function esBoletin(c: CorreoMasivo, ctx: { hiloId: string | null | undefined; conocidos?: readonly string[] }): boolean {
  return senalesMasivo(c).length > 0 && !respondeANuestroHilo(c.encabezados, ctx.hiloId, ctx.conocidos);
}
