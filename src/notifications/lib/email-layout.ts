/**
 * Marco compartido de los correos de Travel Puzzle: encabezado oscuro con logo,
 * cuerpo blanco y pie con logo animado y redes. Funciones puras.
 */
import { BRAND as B } from "./brand";
import { credencialesTexto } from "@/legal/lib/credenciales"; // REQ-11243
import { CONTRATO_PROFECO_PATH, CREDENCIALES_VIGENTES } from "@/legal/lib/credenciales-vista"; // REQ-11386

export const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export const UI = { N9: "#0A1330", N8: "#14214D", LINE: "#E6EBF5", SOFT: "#F4F7FD", DIM: "#9AAEE0", GREEN: "#3DDC84", GREEN_TXT: "#7CE3A1" };
export const FONT = "Poppins,Arial,Helvetica,sans-serif";
export const MONO = "'JetBrains Mono','SFMono-Regular',Menlo,Consolas,'Courier New',monospace";

export interface ContactInfo {
  whatsapp?: string;
  socials?: { name: string; url: string }[];
  assistantUrl?: string;
}

/** Enlace directo a WhatsApp con un mensaje ya escrito. */
export function whatsappUrl(number: string | undefined, text: string): string | null {
  const wa = number?.replace(/\D/g, "");
  return wa ? `https://wa.me/${wa}?text=${encodeURIComponent(text)}` : null;
}

/**
 * REQ-11178 REQ-11389 (regla del PO, 16-12-2026: «para el cliente siempre debemos de buscar que le inicie conversacion
 * poniendo los botones en los correos que enviamos invitandolo a iniciar para que no paguemos en caso que no lo haga pues
 * si se va con plantilla»): todo correo al CLIENTE lleva el botón para escribirle a Mila; si el cliente abre la
 * conversación, Mila contesta dentro de la ventana de 24 h sin plantilla de pago. Los avisos internos no lo llevan.
 */
export const BOTON_MILA = {
  es: "Escríbele a Mila por WhatsApp", en: "Message Mila on WhatsApp",
  // REQ-11476 (PO, 17-12-2026, «A y B»): los 6 idiomas del sitio.
  pt: "Fale com a Mila no WhatsApp", fr: "Écrivez à Mila sur WhatsApp", de: "Mila auf WhatsApp schreiben", it: "Scrivi a Mila su WhatsApp",
} as const;

/** REQ-11476: idioma de los textos de Mila y del pie; lo que no sea uno de los 6 del sitio cae en inglés (como antes). */
export type IdiomaCorreo = keyof typeof BOTON_MILA;
// REQ-11476
export function idiomaCorreo(lang: string): IdiomaCorreo {
  const k = String(lang ?? "").trim().slice(0, 2).toLowerCase();
  return k in BOTON_MILA ? (k as IdiomaCorreo) : "en";
}

/** REQ-11476: mensaje prellenado y nota bajo el botón, por idioma. */
const MILA_TXT: Record<IdiomaCorreo, { sinFolio: (q: string) => string; conFolio: (t: string, f: string, q: string) => string; notaFolio: (f: string) => string; notaSin: string }> = {
  es: { sinFolio: (q) => `Hola Mila, ${q}.`, conFolio: (t, f, q) => `Hola Mila, tengo ${t} ${f} y ${q}.`, notaFolio: (f) => `El mensaje ya lleva tu folio ${f}.`, notaSin: "Mila, nuestra asistente de viajes, te contesta por WhatsApp." },
  en: { sinFolio: (q) => `Hi Mila, ${q}.`, conFolio: (t, f, q) => `Hi Mila, I have ${t} ${f} and ${q}.`, notaFolio: (f) => `The message already includes your reference ${f}.`, notaSin: "Mila, our travel assistant, will reply on WhatsApp." },
  pt: { sinFolio: (q) => `Olá Mila, ${q}.`, conFolio: (t, f, q) => `Olá Mila, tenho ${t} ${f} e ${q}.`, notaFolio: (f) => `A mensagem já inclui seu código ${f}.`, notaSin: "Mila, nossa assistente de viagens, responde pelo WhatsApp." },
  fr: { sinFolio: (q) => `Bonjour Mila, ${q}.`, conFolio: (t, f, q) => `Bonjour Mila, j'ai ${t} ${f} et ${q}.`, notaFolio: (f) => `Le message contient déjà votre référence ${f}.`, notaSin: "Mila, notre assistante de voyage, vous répond sur WhatsApp." },
  de: { sinFolio: (q) => `Hallo Mila, ${q}.`, conFolio: (t, f, q) => `Hallo Mila, ich habe ${t} ${f} und ${q}.`, notaFolio: (f) => `Die Nachricht enthält bereits Ihre Buchungsnummer ${f}.`, notaSin: "Mila, unsere Reiseassistentin, antwortet Ihnen auf WhatsApp." },
  it: { sinFolio: (q) => `Ciao Mila, ${q}.`, conFolio: (t, f, q) => `Ciao Mila, ho ${t} ${f} e ${q}.`, notaFolio: (f) => `Il messaggio include già il tuo codice ${f}.`, notaSin: "Mila, la nostra assistente di viaggio, ti risponde su WhatsApp." },
};

export interface MensajeMila {
  lang: string;
  /** Folio o referencia (SOL-…, TP-…); con él Mila ubica la reserva. */
  folio?: string | null;
  /** Nombre del viaje (se recorta a 80 caracteres). */
  viaje?: string | null;
  /** Lo que quiere el cliente, sin punto final: «tengo una duda», «quiero otra fecha». */
  quiero: string;
  /** Qué tiene el cliente con ese folio (por omisión, «reserva»). */
  tipo?: "reserva" | "solicitud" | "compra";
}

const TIPO_MILA = {
  es: { reserva: "la reserva", solicitud: "la solicitud", compra: "la compra" },
  en: { reserva: "booking", solicitud: "request", compra: "purchase" },
  pt: { reserva: "a reserva", solicitud: "a solicitação", compra: "a compra" },
  fr: { reserva: "la réservation", solicitud: "la demande", compra: "l'achat" },
  de: { reserva: "die Buchung", solicitud: "die Anfrage", compra: "den Kauf" },
  it: { reserva: "la prenotazione", solicitud: "la richiesta", compra: "l'acquisto" },
} as const;

const recorta = (s: string | null | undefined, max: number) => {
  const t = (s ?? "").replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
};

/** REQ-11476: idioma del botón de Mila; como antes, lo que no sea uno de los 6 cae en español. */
const idiomaMila = (lang: string): IdiomaCorreo => {
  const k = String(lang ?? "").trim().slice(0, 2).toLowerCase();
  return k in BOTON_MILA ? (k as IdiomaCorreo) : "es";
};

/** REQ-11178: el mensaje prellenado para Mila, corto, sin emojis y con el folio. */
// REQ-11178 REQ-11389
export function mensajeMila(o: MensajeMila): string {
  const l = idiomaMila(o.lang); // REQ-11476
  const folio = recorta(o.folio, 40);
  const viaje = recorta(o.viaje, 80);
  const quiero = o.quiero.trim().replace(/[.\s]+$/, "");
  if (!folio) return MILA_TXT[l].sinFolio(quiero);
  const v = viaje ? ` (${viaje})` : "";
  return MILA_TXT[l].conFolio(TIPO_MILA[l][o.tipo ?? "reserva"], `${folio}${v}`, quiero);
}

/**
 * REQ-11178 REQ-11389: el botón verde «Escríbele a Mila por WhatsApp» como fila <tr> del cuerpo de renderShell, y su
 * línea para el texto plano. Sin número de WhatsApp no se pinta nada (html y text vacíos).
 */
// REQ-11178 REQ-11389
export function botonMila(o: MensajeMila & { whatsapp?: string | null; secundario?: boolean }): { url: string | null; html: string; text: string } {
  const url = whatsappUrl(o.whatsapp ?? undefined, mensajeMila(o));
  if (!url) return { url: null, html: "", text: "" };
  const l = idiomaMila(o.lang); // REQ-11476
  const label = BOTON_MILA[l];
  const folio = recorta(o.folio, 40);
  const nota = folio ? MILA_TXT[l].notaFolio(folio) : MILA_TXT[l].notaSin;
  // REQ-11862: blanco sobre el verde no llega a 4.5:1 (UX-70); con otro botón principal, este va de contorno (UX-02).
  const estilo = o.secundario ? `border:2px solid #25D366;background:#ffffff;color:${UI.N9}` : `background:#25D366;color:${UI.N9}`;
  const html = `<tr><td data-boton-mila style="padding:22px 26px 0">
<a href="${esc(url)}" style="display:block;${estilo};text-decoration:none;font-weight:700;font-size:16px;padding:16px 20px;border-radius:12px;text-align:center">${esc(label)} &nbsp;→</a>
<div style="font-size:12px;line-height:1.5;color:${B.muted};text-align:center;margin-top:8px">${esc(nota)}</div>
</td></tr>`;
  return { url, html, text: `${label}: ${url}` };
}

/** Piezas de diseño reutilizables; el contador numera las secciones (01, 02…). */
export function kit() {
  const { N9, LINE, DIM } = UI; // botón principal en rojo de marca (el avión del logo)
  let sec = 0;
  return {
    eyebrow: (label: string, color: string = B.lightBlue) =>
      `<div style="font-family:${MONO};font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${color};margin:0 0 6px">${String(++sec).padStart(2, "0")} — ${esc(label)}</div>`,
    h2: (x: string, color: string = N9) =>
      `<h2 style="margin:0 0 16px;font-size:21px;line-height:1.25;font-weight:700;color:${color};letter-spacing:-0.3px">${esc(x)}</h2>`,
    ghost: (href: string, label: string) =>
      `<a href="${esc(href)}" style="display:inline-block;border:1px solid ${LINE};background:#ffffff;color:${N9};text-decoration:none;font-weight:600;font-size:13px;padding:10px 16px;border-radius:10px;margin:4px">${label}</a>`,
    primary: (href: string, label: string) =>
      `<a href="${esc(href)}" style="display:block;background:${B.red};color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;padding:16px 20px;border-radius:12px;text-align:center">${esc(label)} &nbsp;→</a>`,
    passCell: (label: string, value: string) =>
      `<td valign="top" style="padding:14px 16px 16px;width:33%"><div style="font-family:${MONO};font-size:10px;letter-spacing:1.5px;text-transform:uppercase;color:${DIM}">${esc(label)}</div><div style="font-size:14px;font-weight:600;color:#ffffff;margin-top:4px;line-height:1.35">${esc(value)}</div></td>`,
    /** Línea de estado: "● RESERVA CONFIRMADA". */
    status: (label: string, dot: string, text: string) =>
      `<div style="font-family:${MONO};font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${text}"><span style="color:${dot}">●</span>&nbsp; ${esc(label)}</div>`,
  };
}

/**
 * Tarjeta de soporte con el botón redondo de WhatsApp (como el flotante de los sitios):
 * texto a la izquierda, burbuja verde a la derecha. `eyebrow` ya viene armado (numerado).
 * REQ-11178 REQ-11389: además de la burbuja, el botón verde visible con `waLabel` («Escríbele a Mila por WhatsApp»).
 */
export function supportCard(o: {
  eyebrow: string;
  title: string;
  subtitle: string;
  waUrl: string | null;
  waLabel: string;
  iconsBaseUrl?: string;
  assistant?: { url: string; label: string } | null;
}): string {
  const { N9, N8, DIM } = UI;
  if (!o.waUrl && !o.assistant) return "";
  const icons = o.iconsBaseUrl?.replace(/\/+$/, "");
  const bubble = o.waUrl
    ? `<a href="${esc(o.waUrl)}" title="${esc(o.waLabel)}" style="display:inline-block;text-decoration:none">${
        icons
          ? `<img src="${esc(`${icons}/whatsapp.png`)}" width="60" height="60" alt="${esc(o.waLabel)}" style="display:block;width:60px;height:60px;border:0;border-radius:50%;box-shadow:0 6px 18px rgba(37,211,102,0.45)">`
          : `<span style="display:block;width:60px;height:60px;line-height:60px;border-radius:50%;background:#25D366;color:${UI.N9};text-align:center;font-weight:700;font-size:13px">WA</span>`
      }</a>`
    : "";
  return `<tr><td style="padding:26px 22px 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${N9};background-image:linear-gradient(135deg,${N9},${N8});border-radius:16px"><tr>
<td valign="middle" style="padding:22px 8px 22px 22px">
${o.eyebrow}<div style="font-size:19px;line-height:1.25;font-weight:700;color:#ffffff;letter-spacing:-0.3px">${esc(o.title)}</div>
<div style="font-size:13px;line-height:1.5;color:${DIM};margin-top:6px">${esc(o.subtitle)}</div>
${o.waUrl ? `<a data-boton-mila href="${esc(o.waUrl)}" style="display:inline-block;margin-top:12px;background:#25D366;color:${UI.N9};text-decoration:none;font-weight:700;font-size:14px;padding:10px 16px;border-radius:999px">${esc(o.waLabel)} →</a><br>` : ""}
${o.assistant ? `<a href="${esc(o.assistant.url)}" style="display:inline-block;margin-top:12px;color:#ffffff;text-decoration:none;font-weight:600;font-size:13px;border-bottom:1px solid ${B.lightBlue}">✦ ${esc(o.assistant.label)} →</a>` : ""}
</td>
${bubble ? `<td width="92" align="center" valign="middle" style="padding:22px 22px 22px 8px">${bubble}</td>` : ""}
</tr></table>
</td></tr>`;
}

export interface ShellOptions {
  lang: IdiomaCorreo; // REQ-11476: es, en, pt, fr, de, it
  subject: string;
  preheader: string;
  /** Logo fijo para fondo oscuro. */
  logoUrl: string;
  /** Logo animado del pie (GIF sobre fondo oscuro). */
  animatedLogoUrl?: string;
  /** Carpeta con instagram.png, facebook.png, … */
  iconsBaseUrl?: string;
  /** "Mi reserva" en el encabezado (si hay reserva vigente). */
  manageUrl?: string | null;
  /** Enlace de WhatsApp para "Ayuda" y el pie. */
  waUrl?: string | null;
  socials?: { name: string; url: string }[];
  /** Textos del encabezado y pie. */
  labels: { myBooking: string; help: string; follow: string; footer: string; slogan: string };
  /** Crédito extra en el pie (p. ej. del pronóstico). */
  credit?: string | null;
  /** Filas <tr> del cuerpo. */
  body: string;
  /** REQ-11386: origen del sitio para los enlaces legales del pie (por omisión, el de producción). */
  siteUrl?: string;
}

const SITIO = "https://travelpuzzle.com.mx";
const LEGAL: Record<IdiomaCorreo, { contrato: string; terminos: string; privacidad: string; registrado: string }> = {
  es: { contrato: "Contrato de adhesión", terminos: "Términos", privacidad: "Privacidad", registrado: "" },
  en: { contrato: "Consumer contract", terminos: "Terms", privacidad: "Privacy", registrado: "" },
  // REQ-11476: el contrato vinculante es el PDF en español; aquí solo se traduce la etiqueta del enlace.
  pt: { contrato: "Contrato de adesão", terminos: "Termos", privacidad: "Privacidade", registrado: "Contrato de adesão registrado na Profeco nº" },
  fr: { contrato: "Contrat d'adhésion", terminos: "Conditions", privacidad: "Confidentialité", registrado: "Contrat d'adhésion enregistré auprès de la Profeco n°" },
  de: { contrato: "Verbrauchervertrag", terminos: "AGB", privacidad: "Datenschutz", registrado: "Verbrauchervertrag, bei der Profeco registriert, Nr." },
  it: { contrato: "Contratto di adesione", terminos: "Termini", privacidad: "Privacy", registrado: "Contratto di adesione registrato presso la Profeco n." },
};

/** REQ-11476: «RNT … · Contrato … Profeco No. …» del pie; es y en salen de credencialesTexto como siempre. */
// REQ-11476
export function credencialesCorreo(lang: string): string {
  const l = idiomaCorreo(lang);
  if (l === "es" || l === "en") return credencialesTexto(l);
  const c = CREDENCIALES_VIGENTES;
  return [c.rnt ? `RNT ${c.rnt}` : null, c.profeco ? `${LEGAL[l].registrado} ${c.profeco}` : null].filter(Boolean).join(" · ");
}

/**
 * REQ-11386 (referentes mínimos 29 y 30; LFPC art. 86, NOM-010-TUR): pie legal de TODOS los correos al cliente con el RNT
 * y los enlaces al contrato de adhesión (/contrato-de-adhesion), a los términos y al aviso de privacidad.
 */
export function pieLegal(lang: string, siteUrl: string = SITIO): string {
  const t = LEGAL[lang === "es" ? "es" : idiomaCorreo(lang) === "es" ? "en" : idiomaCorreo(lang)]; // REQ-11476 (fuera de los 6, inglés como antes)
  const site = siteUrl.replace(/\/+$/, "") || SITIO;
  const a = (href: string, label: string) => `<a href="${esc(`${site}${href}`)}" style="color:#C9D6F5;text-decoration:underline">${esc(label)}</a>`;
  // El RNT ya va arriba (credencialesTexto); si no hubiera esa línea, va aquí.
  const rnt = !credencialesCorreo(lang) && CREDENCIALES_VIGENTES.rnt ? `RNT ${esc(CREDENCIALES_VIGENTES.rnt)} · ` : "";
  return `<div data-pie-legal style="font-size:11px;color:#9AAEE0;margin-top:4px">${rnt}${a(CONTRATO_PROFECO_PATH, t.contrato)} · ${a("/terminos", t.terminos)} · ${a("/privacidad", t.privacidad)}</div>`;
}

export function renderShell(o: ShellOptions): string {
  const { N9 } = UI;
  const icons = o.iconsBaseUrl?.replace(/\/+$/, "");
  const socials = (o.socials ?? []).filter((x) => /^https:\/\//.test(x.url));
  const iconLink = (name: string, url: string) =>
    icons
      ? `<a href="${esc(url)}" style="display:inline-block;margin:0 0 0 8px;text-decoration:none"><img src="${esc(`${icons}/${name.toLowerCase()}.png`)}" width="36" height="36" alt="${esc(name)}" style="display:block;width:36px;height:36px;border:0"></a>`
      : `<a href="${esc(url)}" style="display:inline-block;color:${B.darkBlue};background:${B.yellow};text-decoration:none;font-size:13px;font-weight:600;padding:6px 12px;border-radius:999px;margin:3px">${esc(name)}</a>`;
  const footerLinks = [...socials.map((x) => iconLink(x.name, x.url)), ...(o.waUrl ? [iconLink("WhatsApp", o.waUrl)] : [])];
  const nav = [
    ...(o.manageUrl ? [`<a href="${esc(o.manageUrl)}" style="color:#ffffff;text-decoration:none">${esc(o.labels.myBooking)}</a>`] : []),
    ...(o.waUrl ? [`<a href="${esc(o.waUrl)}" style="color:#ffffff;text-decoration:none">${esc(o.labels.help)}</a>`] : []),
  ].join(`<span style="color:#34467F">&nbsp;&nbsp;/&nbsp;&nbsp;</span>`);

  return `<!doctype html><html lang="${o.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;600;700&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet">
<title>${esc(o.subject)}</title></head>
<body style="margin:0;padding:0;background:${N9};font-family:${FONT};color:${N9};-webkit-font-smoothing:antialiased">
<div style="display:none;max-height:0;overflow:hidden">${esc(o.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${N9}"><tr><td align="center" style="padding:20px 10px 28px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:20px;overflow:hidden">

<tr><td style="font-size:0;line-height:0;height:3px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td height="3" width="60%" style="background:${B.lightBlue}"></td><td height="3" width="25%" style="background:${B.yellow}"></td><td height="3" width="15%" style="background:${B.red}"></td></tr></table></td></tr>
<tr><td style="background:${N9};padding:14px 22px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td align="left" valign="middle"><img src="${esc(o.logoUrl)}" width="150" alt="Travel Puzzle" style="display:block;width:150px;height:auto;border:0"></td>
<td align="right" valign="middle" style="font-family:${MONO};font-size:11px;letter-spacing:1.5px;text-transform:uppercase;white-space:nowrap">${nav}</td>
</tr></table>
</td></tr>

${o.body}

<tr><td style="padding:30px 0 0;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="background:${N9};padding:20px 22px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td align="left" valign="middle" width="160">${o.animatedLogoUrl ? `<img src="${esc(o.animatedLogoUrl)}" width="150" alt="Travel Puzzle · ${esc(o.labels.slogan)}" style="display:block;width:150px;height:auto;border:0">` : `<div style="font-family:Caveat,'Comic Sans MS',cursive;font-size:24px;color:${B.yellow}">${esc(o.labels.slogan)}</div>`}</td>
<td align="right" valign="middle">
${footerLinks.length ? `<div style="font-family:${MONO};font-size:10px;letter-spacing:2px;text-transform:uppercase;color:${UI.DIM};margin-bottom:10px">${esc(o.labels.follow)}</div>
<div style="margin-bottom:12px">${footerLinks.join("")}</div>` : ""}
<div style="font-size:12px;color:#C9D6F5">${esc(o.labels.footer)}</div>
${credencialesCorreo(o.lang) ? `<div data-credenciales style="font-size:11px;color:#9AAEE0;margin-top:4px">${esc(credencialesCorreo(o.lang))}</div>` : ""}
${pieLegal(o.lang, o.siteUrl)}
${o.credit ? `<div style="font-family:${MONO};font-size:10px;color:#5F73AD;margin-top:4px">${esc(o.credit)}</div>` : ""}
</td></tr></table>
</td></tr>

</table></td></tr></table></body></html>`;
}
