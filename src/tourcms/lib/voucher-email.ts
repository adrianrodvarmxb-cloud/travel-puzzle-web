/**
 * REQ-11174 · REQ-11187 · Voucher de una reserva de Extime confirmada por TourCMS y ya cobrada: folio, número de
 * Extime, pases (un código por pasajero si TourCMS los da) y el voucher del operador. Mismo marco que el boleto de
 * Big Bus (src/octo/lib/ticket-email.ts). Nunca lleva neto ni comisión. Puro.
 */
import { esc, kit, renderShell, supportCard, whatsappUrl, UI, BOTON_MILA, mensajeMila } from "@/notifications/lib/email-layout";
import { BRAND as B } from "@/notifications/lib/brand";
import { htmlPases, textoPases, type EntregaPases } from "@/booking/lib/pases";
import { fechaLarga } from "@/tangol/lib/voucher";

export interface VoucherExtimeInput {
  ref: string;
  title: string;
  date: string;
  time: string;
  pax: string;
  firstName: string;
  logoUrl: string;
  bookingId: string;
  voucherUrl: string;
  lang?: "es" | "en";
  whatsapp?: string;
}

const TT = {
  es: {
    subject: (ref: string) => `Travel Puzzle / Tu reserva confirmada · ${ref}`,
    hero: "Tu reserva está confirmada",
    lead: (n: string) => `Listo, ${n}. Extime Travel confirmó tu reserva. Abajo están tus códigos y el voucher del operador.`,
    ref: "Folio Travel Puzzle", exp: "Experiencia", date: "Fecha", time: "Hora", pax: "Personas", op: "Número de Extime",
    voucher: "Abrir voucher del operador", policyTitle: "Cancelaciones y cambios",
    policy: "Si necesitas cancelar o cambiar algo, escríbenos por WhatsApp con tu folio. Lo revisamos con el operador según su política de cancelación de esta experiencia.",
    help: "¿Dudas antes de tu experiencia?", waSub: "Toca el botón y escríbele a Mila por WhatsApp; ya lleva tu folio.",
    quiero: "tengo una duda sobre mi reserva", support: "Soporte",
  },
  en: {
    subject: (ref: string) => `Travel Puzzle / Your booking is confirmed · ${ref}`,
    hero: "Your booking is confirmed",
    lead: (n: string) => `All set, ${n}. Extime Travel confirmed your booking. Your codes and the operator's voucher are below.`,
    ref: "Travel Puzzle reference", exp: "Experience", date: "Date", time: "Time", pax: "People", op: "Extime reference",
    voucher: "Open operator voucher", policyTitle: "Cancellations and changes",
    policy: "If you need to cancel or change anything, message us on WhatsApp with your reference. We check it with the operator under the cancellation policy of this experience.",
    help: "Questions before your experience?", waSub: "Tap the button to message Mila on WhatsApp; your reference is already included.",
    quiero: "I have a question about my booking", support: "Support",
  },
} as const;

const LABELS = { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: "Te armamos tu viaje" };

// REQ-11174 REQ-11187
export function voucherExtime(i: VoucherExtimeInput, pases: EntregaPases) {
  const lang = i.lang === "en" ? "en" : "es";
  const t = TT[lang];
  const subject = t.subject(i.ref);
  const lead = t.lead(i.firstName);
  const info: [string, string][] = [
    [t.ref, i.ref], [t.exp, i.title], [t.date, fechaLarga(i.date, lang)], ...(i.time ? [[t.time, i.time] as [string, string]] : []), [t.pax, i.pax], [t.op, i.bookingId],
  ];
  const voucher = /^https:\/\//.test(i.voucherUrl) ? i.voucherUrl : null;
  const k = kit();
  const waUrl = whatsappUrl(i.whatsapp, mensajeMila({ lang, folio: i.ref, viaje: i.title, quiero: t.quiero }));
  const filas = `<table role="presentation" style="margin-top:16px;width:100%;background:${UI.SOFT};border:1px solid ${UI.LINE};border-radius:12px;padding:10px 16px">${info
    .map(([a, v]) => `<tr><td style="padding:6px 0;color:${B.muted};font-size:13px;width:130px">${esc(a)}</td><td style="padding:6px 0;color:${UI.N9};font-size:14px;font-weight:600">${esc(v)}</td></tr>`)
    .join("")}</table>`;
  const body = `<tr><td style="padding:26px">
<h1 style="margin:0 0 8px;font-size:24px;line-height:1.2;color:${UI.N9}">${esc(t.hero)}</h1>
<p style="font-size:15px;line-height:1.55;color:${UI.N9};margin:0">${esc(lead)}</p>
${filas}
${htmlPases(pases)}
${voucher ? `<div style="margin-top:16px">${k.primary(voucher, t.voucher)}</div>` : ""}
<div style="margin-top:18px;padding:14px 16px;border:1px solid ${UI.LINE};border-radius:12px"><p style="margin:0 0 6px;font-weight:700;color:${UI.N9}">${esc(t.policyTitle)}</p><p style="margin:4px 0;font-size:13px;line-height:1.5;color:${UI.N9}">${esc(t.policy)}</p></div>
</td></tr>
${supportCard({ eyebrow: k.eyebrow(t.support), title: t.help, subtitle: t.waSub, waUrl, waLabel: BOTON_MILA[lang] })}`;
  const text = [
    subject, "", lead, "", ...info.map(([a, v]) => `${a}: ${v}`), "", ...textoPases(pases),
    ...(voucher ? ["", `${t.voucher}: ${voucher}`] : []), "", t.policyTitle, t.policy, ...(waUrl ? ["", `${BOTON_MILA[lang]}: ${waUrl}`] : []),
  ].join("\n");
  return { subject, html: renderShell({ lang, subject, preheader: lead, logoUrl: i.logoUrl, waUrl, labels: { ...LABELS, help: lang === "en" ? "Help" : "Ayuda" }, body }), text };
}
