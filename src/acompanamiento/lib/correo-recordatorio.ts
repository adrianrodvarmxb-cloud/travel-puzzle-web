/**
 * REQ-11356 (frente #1206; auditoría con API, hallazgo 6; referentes 17 y 19): recordatorio por correo de una reserva
 * con API confirmada (Tangol, Big Bus), 48 h antes y la mañana del tour, como el de FREETOUR. Lleva: tour, fecha y
 * hora locales, punto de encuentro con Google Maps (o la recogida), número de confirmación y contacto del operador,
 * qué llevar, política de cancelación, «¿No encuentras a tu guía?» y la ayuda de Travel Puzzle por WhatsApp.
 * Puro: mismo marco visual que los demás correos.
 */
import { esc, kit, renderShell, supportCard, whatsappUrl, UI, BOTON_MILA, mensajeMila } from "@/notifications/lib/email-layout"; // REQ-11178
import { BRAND as B } from "@/notifications/lib/brand";
import { assistanceFor } from "@/booking/lib/destination-assistance";
import { contactosHtml, contactosTexto, contactosVoucher, filaOperador, telefonoOperador } from "@/booking/lib/contactos-voucher"; // REQ-11191 REQ-11133
import { fechaLarga } from "@/tangol/lib/voucher";
import { reembolsoTotal } from "@/payments/lib/reembolso-total"; // REQ-11403

export type RecordatorioLang = "es" | "en";

export interface RecordatorioInput {
  lang: RecordatorioLang;
  variante: "reminder48" | "dayOf";
  ref: string;
  firstName: string;
  tourTitle: string;
  optionName: string | null;
  /** AAAA-MM-DD local. */
  fecha: string;
  /** HH:MM local; null si no hay (Big Bus: válido todo el día). */
  hora: string | null;
  /** Id del proveedor (`tangol`, `bigbus-octo`…): de aquí sale el contacto del operador (REQ-10798). */
  proveedor: string;
  /** Nombre del operador si no hay ficha de asistencia (p. ej. «Big Bus Tours»). */
  operador?: string | null;
  confirmacion: string | null;
  puntoEncuentro: string | null;
  mapsUrl: string | null;
  recogida: string | null;
  duracion: string | null;
  queLlevar: string[];
  /** Horas para cancelar sin cargo; null = no se afirma plazo. */
  horasCancelacion: number | null;
  calendario?: { google: string; outlook: string } | null;
  logoUrl: string;
  whatsapp?: string;
}

const T = {
  es: {
    subject: { reminder48: (t: string, r: string) => `Travel Puzzle / Tu tour es en 2 días · ${t} · ${r}`, dayOf: (t: string, r: string) => `Travel Puzzle / Hoy es tu tour · ${t} · ${r}` },
    status: { reminder48: "Faltan 2 días", dayOf: "Es hoy" },
    hero: { reminder48: "Tu tour es en 2 días", dayOf: "¡Hoy es tu tour!" },
    intro: (n: string) => `Hola ${n}: te dejamos todo lo que necesitas para el día del tour. Llega 15 minutos antes.`,
    tour: "Tour", option: "Opción", when: "Fecha", time: "Hora de salida", allDay: "Válido todo el día", conf: "Confirmación del operador", ref: "Folio Travel Puzzle",
    meeting: "Punto de encuentro", pickup: "Recogida", duration: "Duración", operator: "Opera en destino", phone: "Teléfono del operador (24 h)", maps: "Ver en Google Maps",
    bring: "Qué llevar", policyTitle: "Cancelaciones",
    policyHours: (h: number) => `Puedes pedir la cancelación hasta ${h} horas antes de la salida; después ya no se puede cancelar. ${reembolsoTotal("enPlazo", "es")}`, // REQ-11403
    policyNone: "El plazo para cancelar depende del tour; escríbenos y te lo confirmamos.",
    lost: "¿No encuentras a tu guía?", lostSteps: (tel: string | null) => ["Revisa el punto de encuentro y la hora en este correo.", ...(tel ? [`Llama al operador: ${tel}.`] : []), "Escríbenos por WhatsApp con tu folio y te ayudamos."],
    calendar: "Agregar a mi calendario",
    help: "¿Dudas antes del tour?", waSub: "Toca el botón y escríbele a Mila por WhatsApp; ya lleva tu folio.", whatsapp: BOTON_MILA.es /* REQ-11178; LEGACY: «Escríbenos por WhatsApp» */, support: "Ayuda de Travel Puzzle",
    waText: (r: string, viaje?: string | null) => mensajeMila({ lang: "es", folio: r, viaje, quiero: "tengo una duda" }), // REQ-11178
    labels: { myBooking: "Mi reserva", help: "Ayuda", follow: "Síguenos", footer: "Travel Puzzle México · travelpuzzle.com.mx", slogan: "Te armamos tu viaje" },
  },
  en: {
    subject: { reminder48: (t: string, r: string) => `Travel Puzzle / Your tour is in 2 days · ${t} · ${r}`, dayOf: (t: string, r: string) => `Travel Puzzle / Your tour is today · ${t} · ${r}` },
    status: { reminder48: "2 days to go", dayOf: "It's today" },
    hero: { reminder48: "Your tour is in 2 days", dayOf: "Your tour is today!" },
    intro: (n: string) => `Hi ${n}, here is everything you need for the day of the tour. Please arrive 15 minutes early.`,
    tour: "Tour", option: "Option", when: "Date", time: "Departure time", allDay: "Valid all day", conf: "Operator confirmation", ref: "Travel Puzzle reference",
    meeting: "Meeting point", pickup: "Pick-up", duration: "Duration", operator: "Operated on site by", phone: "Operator phone (24 h)", maps: "Open in Google Maps",
    bring: "What to bring", policyTitle: "Cancellations",
    policyHours: (h: number) => `You can request a cancellation up to ${h} hours before departure; after that it can no longer be cancelled. ${reembolsoTotal("enPlazo", "en")}`, // REQ-11403
    policyNone: "The cancellation deadline depends on the tour; message us and we will confirm it.",
    lost: "Can't find your guide?", lostSteps: (tel: string | null) => ["Check the meeting point and time in this email.", ...(tel ? [`Call the operator: ${tel}.`] : []), "Message us on WhatsApp with your reference and we will help."],
    calendar: "Add to my calendar",
    help: "Questions before the tour?", waSub: "Tap the button to message Mila on WhatsApp; your reference is already included.", whatsapp: BOTON_MILA.en /* REQ-11178 */, support: "Travel Puzzle help",
    waText: (r: string, viaje?: string | null) => mensajeMila({ lang: "en", folio: r, viaje, quiero: "I have a question" }), // REQ-11178
    labels: { myBooking: "My booking", help: "Help", follow: "Follow us", footer: "Travel Puzzle México · travelpuzzle.com.mx", slogan: "We build your trip" },
  },
} as const;

/** Asunto, HTML y texto del recordatorio. */
// REQ-11356
export function correoRecordatorio(i: RecordatorioInput): { subject: string; html: string; text: string } {
  const t = T[i.lang];
  const a = assistanceFor(i.proveedor);
  const operador = a?.operator ?? i.operador?.trim() ?? null;
  const telOp = telefonoOperador(i.proveedor); // REQ-11191: asistencia autorizada o expediente
  const tel = telOp?.telefono ?? null;
  const subject = t.subject[i.variante](i.tourTitle, i.ref);
  const rows: [string, string][] = [
    [t.tour, i.tourTitle],
    ...(i.optionName ? [[t.option, i.optionName] as [string, string]] : []),
    [t.when, fechaLarga(i.fecha, i.lang)],
    [t.time, i.hora ?? t.allDay],
    ...(i.recogida ? [[t.pickup, i.recogida] as [string, string]] : i.puntoEncuentro ? [[t.meeting, i.puntoEncuentro] as [string, string]] : []),
    ...(i.duracion ? [[t.duration, i.duracion] as [string, string]] : []),
    ...(i.confirmacion ? [[t.conf, i.confirmacion] as [string, string]] : []),
    ...filaOperador(operador, i.lang), // REQ-11133 (antes t.operator, «Opera en destino»)
    [t.ref, i.ref],
  ];
  // REQ-11191: el teléfono del operador ya no va en la tabla: va en «El día del tour», después del de Travel Puzzle.
  const contactos = contactosVoucher({ lang: i.lang, whatsapp: i.whatsapp, operador, telefonoOperador: telOp, puntoEncuentro: i.recogida ?? i.puntoEncuentro, recogida: !!i.recogida });
  const maps = !i.recogida && i.puntoEncuentro && i.mapsUrl && /^https:\/\//.test(i.mapsUrl) ? i.mapsUrl : null;
  const llevar = i.queLlevar.filter(Boolean);
  const policy = i.horasCancelacion != null && i.horasCancelacion > 0 ? t.policyHours(i.horasCancelacion) : t.policyNone;
  const pasos = t.lostSteps(tel);
  const cal = i.calendario && /^https:\/\//.test(i.calendario.google) ? i.calendario : null;
  const waUrl = whatsappUrl(i.whatsapp, t.waText(i.ref, i.tourTitle));
  const k = kit();
  const { N9, LINE, SOFT } = UI;
  const caja = (titulo: string, lineas: string[]) =>
    `<div style="margin-top:14px;padding:14px 16px;border:1px solid ${LINE};border-radius:12px"><p style="margin:0 0 6px;font-weight:700;color:${N9}">${esc(titulo)}</p>${lineas.map((x) => `<p style="margin:3px 0;font-size:13px;line-height:1.5;color:${N9}">${esc(x)}</p>`).join("")}</div>`;
  const body = `<tr><td style="padding:26px 26px 0">
${k.status(t.status[i.variante], UI.GREEN, B.muted)}
<h1 style="margin:8px 0;font-size:24px;line-height:1.2;color:${N9}">${esc(t.hero[i.variante])}</h1>
<p style="font-size:15px;line-height:1.55;color:${N9};margin:0">${esc(t.intro(i.firstName))}</p>
<table role="presentation" style="margin-top:16px;width:100%;background:${SOFT};border:1px solid ${LINE};border-radius:12px;padding:10px 16px">${rows
    .map(([x, y]) => `<tr><td style="padding:6px 0;color:${B.muted};font-size:13px;width:150px;vertical-align:top">${esc(x)}</td><td style="padding:6px 0;color:${N9};font-size:14px;font-weight:600">${esc(y)}</td></tr>`).join("")}</table>
${maps ? `<p style="margin:12px 0 0"><a href="${esc(maps)}" style="font-size:14px;font-weight:700;color:${B.lightBlue};text-decoration:none">${esc(t.maps)} →</a></p>` : ""}
${llevar.length ? caja(t.bring, llevar.map((x) => `· ${x}`)) : ""}
${caja(t.policyTitle, [policy])}
${contactosHtml(contactos)}
${caja(t.lost, pasos.map((p, n) => `${n + 1}. ${p}`))}
${cal ? `<div style="margin-top:14px">${k.ghost(cal.google, "Google Calendar +")} ${k.ghost(cal.outlook, "Outlook +")}<div style="font-size:12px;color:${B.muted};margin-top:6px">${esc(t.calendar)}</div></div>` : ""}
</td></tr>
${supportCard({ eyebrow: k.eyebrow(t.support), title: t.help, subtitle: t.waSub, waUrl, waLabel: t.whatsapp })}`;
  const html = renderShell({ lang: i.lang, subject, preheader: `${t.hero[i.variante]} · ${i.tourTitle}`, logoUrl: i.logoUrl, waUrl, labels: t.labels, body });
  const text = [
    subject, "", t.intro(i.firstName), "", ...rows.map(([x, y]) => `${x}: ${y}`),
    ...(maps ? [`${t.maps}: ${maps}`] : []),
    ...(llevar.length ? ["", `${t.bring}:`, ...llevar.map((x) => `- ${x}`)] : []),
    "", t.policyTitle, policy, "", ...contactosTexto(contactos), "", t.lost, ...pasos.map((p, n) => `${n + 1}. ${p}`),
    ...(cal ? ["", `${t.calendar}: ${cal.google}`] : []),
    ...(waUrl ? ["", `${t.whatsapp}: ${waUrl}`] : []),
  ].join("\n");
  return { subject, html, text };
}
