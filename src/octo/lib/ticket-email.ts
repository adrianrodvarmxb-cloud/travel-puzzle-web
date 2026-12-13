/** Correos de la compra directa de Big Bus (ola 3). Puro. */
import { reembolsoTotal } from "@/payments/lib/reembolso-total"; // REQ-11403
import { esc, kit, renderShell, supportCard, whatsappUrl, UI } from "@/notifications/lib/email-layout";
import { BRAND as B } from "@/notifications/lib/brand";
import { assistanceRows } from "@/booking/lib/destination-assistance";
import { fechaLarga } from "@/tangol/lib/voucher";
import type { Delivery } from "./booking-flow";
import { operatorRows } from "@/booking/lib/destination-assistance"; // REQ-11413
import { bloqueTelefonoHtml, bloqueTelefonoOperador, bloqueTelefonoTexto, telefonoOperadorDe, USAR_BLOQUE_TELEFONO } from "@/booking/lib/telefono-dia-tour"; // REQ-11413

export type TicketLang = "es" | "en";

export interface TicketMailInput {
  ref: string;
  title: string;
  date: string;
  pax: string;
  firstName: string;
  logoUrl: string;
  /** REQ-11368: idioma de la compra (es/en); sin él, español. */
  lang?: TicketLang;
  /** REQ-11368: WhatsApp del sitio (WHATSAPP_NUMBER) para la tarjeta de ayuda. */
  whatsapp?: string;
  /** REQ-11358: enlaces «Agregar a mi calendario»; opcional. */
  calendario?: { google: string; outlook: string } | null;
  /**
   * REQ-11413/REQ-11414: teléfono de emergencia del operador para el día del tour. Sin él, el de su convenio
   * (`telefonoOperadorDe("bigbus")`, hoy null: Big Bus no tiene número verificable) → no se pinta nada.
   */
  telefonoOperador?: string | null;
}

/** REQ-11368: textos del boleto en es/en (como el voucher de Tangol). REQ-11403 (decide REQ-11391): en plazo, reembolso total en pesos; sin plazo de devolución. */
const TT = {
  es: {
    subject: (ref: string) => `Travel Puzzle / Tu boleto · ${ref}`,
    hero: "Tu boleto",
    lead: (n: string) => `Listo, ${n}. Tu compra quedó confirmada. Muestra el código en tu celular al subir.`,
    ref: "Folio Travel Puzzle", exp: "Experiencia", date: "Fecha", pax: "Personas", op: "Referencia del operador",
    code: "Código de tu reserva", ticket: (n: number) => `Boleto ${n}`, codeShort: "Código", pdf: "Abrir boleto (PDF con QR)",
    policyTitle: "Cancelaciones y cambios",
    policy: [
      "Si necesitas cancelar o cambiar algo, escríbenos por WhatsApp con tu folio o entra a Mis reservas en tu cuenta de Travel Puzzle.",
      "Revisamos con el operador si tu boleto todavía se puede cancelar según su opción (un boleto usado o con la fecha pasada ya no se puede). Si el operador acepta la cancelación dentro de su plazo, te reembolsamos el total de lo que pagaste, en pesos.", // REQ-11403
    ],
    help: "¿Dudas antes de subir?", waSub: "Toca el botón y escríbenos por WhatsApp; ya lleva tu folio.",
    waText: (ref: string) => `Hola Travel Puzzle, tengo el boleto de Big Bus ${ref} y tengo una duda.`,
    whatsapp: "Escríbenos por WhatsApp", support: "Soporte",
  },
  en: {
    subject: (ref: string) => `Travel Puzzle / Your ticket · ${ref}`,
    hero: "Your ticket",
    lead: (n: string) => `All set, ${n}. Your purchase is confirmed. Show the code on your phone when you board.`,
    ref: "Travel Puzzle reference", exp: "Experience", date: "Date", pax: "People", op: "Operator reference",
    code: "Your booking code", ticket: (n: number) => `Ticket ${n}`, codeShort: "Code", pdf: "Open ticket (PDF with QR)",
    policyTitle: "Cancellations and changes",
    policy: [
      "If you need to cancel or change anything, message us on WhatsApp with your reference or go to My bookings in your Travel Puzzle account.",
      "We check with the operator whether your ticket can still be cancelled under its option (a used ticket or a past date can no longer be cancelled). If the operator accepts the cancellation within its window, we refund everything you paid, in Mexican pesos.", // REQ-11403
    ],
    help: "Questions before boarding?", waSub: "Tap the button to message us on WhatsApp; your reference is already included.",
    waText: (ref: string) => `Hi Travel Puzzle, I have Big Bus ticket ${ref} and I have a question.`,
    whatsapp: "Message us on WhatsApp", support: "Support",
  },
} as const;

const LABELS = { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: "Te armamos tu viaje" };

function rows(list: [string, string][]) {
  return `<table role="presentation" style="margin-top:16px;width:100%;background:${UI.SOFT};border:1px solid ${UI.LINE};border-radius:12px;padding:10px 16px">${list
    .map(([k, v]) => `<tr><td style="padding:6px 0;color:${B.muted};font-size:13px;width:130px">${esc(k)}</td><td style="padding:6px 0;color:${UI.N9};font-size:14px;font-weight:600">${esc(v)}</td></tr>`)
    .join("")}</table>`;
}

/**
 * Boleto: un código por reserva (voucher) o uno por persona (ticket), con la referencia del operador debajo
 * de cada código (regla de Ventrata). El PDF del operador trae el QR para escanear.
 */
// REQ-3420 REQ-11368
export function buildTicketEmail(i: TicketMailInput, d: Delivery) {
  const lang: TicketLang = i.lang === "en" ? "en" : "es";
  const t = TT[lang];
  const subject = t.subject(i.ref);
  const lead = t.lead(i.firstName);
  const ref = d.supplierReference ?? "—";
  const info: [string, string][] = [
    [t.ref, i.ref],
    [t.exp, i.title],
    [t.date, fechaLarga(i.date, lang)], // REQ-11368
    [t.pax, i.pax],
    [t.op, ref],
    // REQ-11368: vacío hasta que Big Bus autorice datos de asistencia (REQ-10798); REQ-11413: el teléfono va en su bloque.
    ...(USAR_BLOQUE_TELEFONO ? operatorRows("bigbus", lang) : assistanceRows("bigbus", lang)),
  ];
  const k = kit();
  const codes = d.items
    .map((it, n) => {
      const label = it.kind === "voucher" ? t.code : t.ticket(n + 1);
      const pdf = it.pdfUrl ? `<div style="margin-top:10px">${k.primary(it.pdfUrl, t.pdf)}</div>` : "";
      const qr = it.qr ? `<div style="font-family:monospace;font-size:18px;font-weight:700;color:${UI.N9};margin-top:4px">${esc(it.qr)}</div>` : "";
      return `<div style="margin-top:16px;padding:14px 16px;border:1px solid ${UI.LINE};border-radius:12px"><div style="font-size:13px;color:${B.muted}">${esc(label)}</div>${qr}<div style="font-size:12px;color:${B.muted};margin-top:4px">Ref. ${esc(ref)}</div>${pdf}</div>`;
    })
    .join("");
  const waUrl = whatsappUrl(i.whatsapp, t.waText(i.ref));
  // REQ-11413: «Teléfono del operador (solo el día del tour)», solo con un número verificado.
  const telOperador = USAR_BLOQUE_TELEFONO ? bloqueTelefonoOperador(i.telefonoOperador ?? telefonoOperadorDe("bigbus"), lang) : null;
  const policy = `<div style="margin-top:18px;padding:14px 16px;border:1px solid ${UI.LINE};border-radius:12px"><p style="margin:0 0 6px;font-weight:700;color:${UI.N9}">${esc(t.policyTitle)}</p>${t.policy
    .map((p) => `<p style="margin:4px 0;font-size:13px;line-height:1.5;color:${UI.N9}">${esc(p)}</p>`).join("")}</div>`;
  const body = `<tr><td style="padding:26px">
<h1 style="margin:0 0 8px;font-size:24px;line-height:1.2;color:${UI.N9}">${esc(t.hero)}</h1>
<p style="font-size:15px;line-height:1.55;color:${UI.N9};margin:0">${esc(lead)}</p>
${rows(info)}
${codes}
${bloqueTelefonoHtml(telOperador)}
${policy}
${i.calendario && /^https:\/\//.test(i.calendario.google) ? `<div style="margin-top:16px">${kit().ghost(i.calendario.google, "Google Calendar +")} ${kit().ghost(i.calendario.outlook, "Outlook +")}<div style="font-size:12px;color:${B.muted};margin-top:6px">Agregar a mi calendario · también va adjunto el archivo (.ics).</div></div>` : ""}
</td></tr>
${supportCard({ eyebrow: k.eyebrow(t.support), title: t.help, subtitle: t.waSub, waUrl, waLabel: t.whatsapp })}`;
  const text = [
    subject,
    "",
    lead,
    "",
    ...info.map(([a, v]) => `${a}: ${v}`),
    "",
    ...d.items.map((it, n) => `${it.kind === "voucher" ? t.codeShort : t.ticket(n + 1)}: ${it.qr ?? "—"} (Ref. ${ref})${it.pdfUrl ? ` · PDF: ${it.pdfUrl}` : ""}`),
    ...(telOperador ? ["", ...bloqueTelefonoTexto(telOperador)] : []), // REQ-11413
    "",
    t.policyTitle,
    ...t.policy,
    ...(waUrl ? ["", `${t.whatsapp}: ${waUrl}`] : []),
    ...(i.calendario ? ["", `Agregar a mi calendario: ${i.calendario.google}`] : []),
  ].join("\n");
  return { subject, html: renderShell({ lang, subject, preheader: lead, logoUrl: i.logoUrl, waUrl, labels: { ...LABELS, help: lang === "en" ? "Help" : "Ayuda" }, body }), text };
}

/**
 * REQ-11367: al cliente, cuando ya pagó y Big Bus todavía no confirma (needs_attention). Sin prometer reembolso,
 * monto ni plazo: el equipo resuelve a mano (aviso interno aparte). Cobro directo vs retención = decisión del PO.
 */
// REQ-11367
export function buildConfirmingCustomerEmail(i: { ref: string; title: string; firstName: string; logoUrl: string; lang?: TicketLang; whatsapp?: string }) {
  const en = i.lang === "en";
  const subject = en ? `Travel Puzzle / We are confirming your ticket · ${i.ref}` : `Travel Puzzle / Estamos confirmando tu boleto · ${i.ref}`;
  const lead = en
    ? `Hi ${i.firstName}, we received your payment for «${i.title}». We are confirming your ticket with the operator and will email it to you as soon as we have it. If anything comes up, we will contact you to sort it out.`
    : `Hola ${i.firstName}: Recibimos tu pago de «${i.title}». Estamos confirmando tu boleto con el operador y te lo mandamos por correo en cuanto lo tengamos. Si surge algo, te escribimos para resolverlo contigo.`;
  const waUrl = whatsappUrl(i.whatsapp, en ? `Hi Travel Puzzle, I have Big Bus purchase ${i.ref}.` : `Hola Travel Puzzle, tengo la compra de Big Bus ${i.ref}.`);
  const k = kit();
  const body = `<tr><td style="padding:26px"><h1 style="margin:0 0 8px;font-size:24px;color:${UI.N9}">${esc(en ? "We are confirming your ticket" : "Estamos confirmando tu boleto")}</h1><p style="font-size:15px;line-height:1.55;color:${UI.N9};margin:0">${esc(lead)}</p><p style="font-size:13px;color:${B.muted};margin:12px 0 0">${esc(`${en ? "Reference" : "Folio"}: ${i.ref}`)}</p></td></tr>
${supportCard({ eyebrow: k.eyebrow(en ? "Support" : "Soporte"), title: en ? "Questions?" : "¿Dudas?", subtitle: en ? "Message us on WhatsApp; your reference is already included." : "Escríbenos por WhatsApp; ya lleva tu folio.", waUrl, waLabel: en ? "Message us on WhatsApp" : "Escríbenos por WhatsApp" })}`;
  const text = [subject, "", lead, "", `${en ? "Reference" : "Folio"}: ${i.ref}`, ...(waUrl ? ["", `WhatsApp: ${waUrl}`] : [])].join("\n");
  return { subject, html: renderShell({ lang: en ? "en" : "es", subject, preheader: lead, logoUrl: i.logoUrl, waUrl, labels: { ...LABELS, help: en ? "Help" : "Ayuda" }, body }), text };
}

/** Aviso interno cuando algo requiere a una persona (pago sin confirmar, cancelación por reembolsar). */
// REQ-3419, REQ-3421
export function buildOctoTeamEmail(subject: string, lines: string[], logoUrl: string) {
  const text = lines.join("\n");
  const body = `<tr><td style="padding:26px"><h1 style="margin:0 0 10px;font-size:22px;color:${UI.N9}">${esc(subject)}</h1><pre style="font-family:inherit;font-size:14px;line-height:1.6;color:${UI.N9};white-space:pre-wrap;margin:0">${esc(text)}</pre></td></tr>`;
  const html = renderShell({ lang: "es", subject, preheader: subject, logoUrl, labels: { ...LABELS, footer: "Aviso interno · Travel Puzzle" }, body });
  return { subject, html, text };
}

/** Al cliente: recibimos la cancelación. REQ-11403: Big Bus solo cancela dentro de su plazo (`cancellable`): reembolso total en pesos. */
// REQ-3421, REQ-11403
export function buildCancelCustomerEmail(i: { ref: string; title: string; firstName: string; logoUrl: string }) {
  const subject = `Travel Puzzle / Cancelación recibida · ${i.ref}`;
  const lead = `Hola ${i.firstName}, tu cancelación de «${i.title}» quedó registrada con el operador. ${reembolsoTotal("cancelada", "es")}`;
  const body = `<tr><td style="padding:26px"><h1 style="margin:0 0 8px;font-size:24px;color:${UI.N9}">Cancelación recibida</h1><p style="font-size:15px;line-height:1.55;color:${UI.N9};margin:0">${esc(lead)}</p></td></tr>`;
  return { subject, html: renderShell({ lang: "es", subject, preheader: lead, logoUrl: i.logoUrl, labels: LABELS, body }), text: [subject, "", lead].join("\n") };
}
