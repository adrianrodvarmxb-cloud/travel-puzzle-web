/**
 * REQ-11325 (plan de reservas de Tangol, REQ-10564; G4) · Voucher de Tangol para el cliente, cuando Tangol confirmó y
 * ya se cobró. Puro: arma asunto, texto y HTML con la marca de los correos de pagos. Solo lo que le corresponde al
 * pasajero: tour, fecha y hora, opción, personas, número de confirmación de Tangol, recogida, lo cobrado en MXN, el
 * plazo de cancelación (`HoursCancelation` de las tarifas, si se tiene) y a quién escribir. Nunca neto, comisión ni
 * ResellerId (REQ-1543). Operador y asistencia en destino: REQ-10798. Idioma: el de la solicitud (es/en; el resto, es).
 */
import { esc, kit, renderShell, supportCard, whatsappUrl, UI } from "@/notifications/lib/email-layout";
import { BRAND as B } from "@/notifications/lib/brand";
import { assistanceRows } from "@/booking/lib/destination-assistance";
import { constanciaContratacion, formatMXN } from "@/payments/lib/email";
import type { MakeBookingInput, MakeBookingResult } from "./booking";

export type VoucherLang = "es" | "en";

export interface VoucherTangolInput {
  lang: VoucherLang;
  /** Folio de la solicitud (SOL-… / TP-…). */
  ref: string;
  firstName: string;
  tourTitle: string;
  optionName: string | null;
  /** AAAA-MM-DD */
  date: string;
  /** HH:MM de salida; null si no se tiene. */
  time: string | null;
  adults: number;
  children: number;
  infants: number;
  travellers?: { firstName: string; lastName: string }[];
  /** BookingConfirmation de Tangol. */
  bookingConfirmation: string;
  pickUpLocation: string | null;
  pickUpTime: string | null;
  /** Lo cobrado, en centavos de MXN (el mismo monto del pago). */
  centavos: number;
  /** HoursCancelation de la opción; null = no se afirma plazo. */
  hoursCancelation: number | null;
  logoUrl: string;
  siteUrl: string;
  whatsapp?: string;
  /**
   * REQ-11339: datos de la agencia (primer párrafo de /terminos) para la constancia de contratación (NOM-010-TUR,
   * REQ-3523) con el contrato de adhesión Profeco (REQ-11242), términos y aviso de privacidad. Sin ella, no sale el bloque.
   */
  empresa?: string;
}

const MESES = {
  es: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
} as const;
const DIAS = {
  es: ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
} as const;

/** Fecha larga sin `Intl` (render determinista, INC-001). Si no es AAAA-MM-DD, devuelve el texto tal cual. */
// REQ-11325
export function fechaLarga(iso: string, lang: VoucherLang): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dow = DIAS[lang][new Date(Date.UTC(y, mo - 1, d)).getUTCDay()];
  return lang === "en" ? `${dow}, ${MESES.en[mo - 1]} ${d}, ${y}` : `${dow} ${d} de ${MESES.es[mo - 1]} de ${y}`;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function personas(i: VoucherTangolInput): string {
  const t = i.lang === "en"
    ? { a: ["adult", "adults"], c: ["child", "children"], i: ["infant", "infants"] }
    : { a: ["adulto", "adultos"], c: ["niño", "niños"], i: ["bebé", "bebés"] };
  return [[i.adults, t.a], [i.children, t.c], [i.infants, t.i]].filter(([n]) => (n as number) > 0).map(([n, w]) => plural(n as number, (w as string[])[0], (w as string[])[1])).join(", ");
}

const T = {
  es: {
    subject: (ref: string) => `Travel Puzzle / Tu reserva está confirmada · ${ref}`,
    status: "Reserva confirmada",
    hero: "¡Tu reserva está confirmada!",
    intro: (n: string) => `Hola ${n}: Tangol Tours confirmó tu lugar y el cobro ya se hizo en tu tarjeta. Guarda este correo: es tu comprobante para el día del tour.`,
    tour: "Tour", option: "Opción", when: "Fecha", time: "Hora de salida", who: "Personas", names: "Viajeros",
    conf: "Confirmación de Tangol", pickup: "Recogida", pickupTime: "Hora de recogida", paid: "Cobrado", ref: "Folio Travel Puzzle",
    policyTitle: "Cancelaciones y cambios",
    policyHours: (h: number) => `Puedes pedir la cancelación hasta ${h} horas antes de la salida; pasado ese plazo ya no se puede cancelar.`,
    policyNone: "El plazo para cancelar depende del tour; te lo confirmamos al momento.",
    policyHow: "Para cancelar o cambiar algo, escríbenos por WhatsApp con tu folio y lo gestionamos con el operador.",
    help: "¿Dudas antes del tour?",
    waSub: "Toca el botón y escríbenos por WhatsApp; ya lleva tu folio.",
    waText: (ref: string) => `Hola Travel Puzzle, tengo la reserva ${ref} y tengo una duda.`,
    whatsapp: "Escríbenos por WhatsApp", support: "Soporte",
    myBooking: "Mi reserva", helpShort: "Ayuda", follow: "Síguenos", slogan: "Te armamos tu viaje", footer: "Travel Puzzle México · travelpuzzle.com.mx",
    show: "Presenta este correo (o el número de confirmación) al operador el día del tour.",
  },
  en: {
    subject: (ref: string) => `Travel Puzzle / Your booking is confirmed · ${ref}`,
    status: "Booking confirmed",
    hero: "Your booking is confirmed!",
    intro: (n: string) => `Hi ${n}, Tangol Tours confirmed your spot and your card has been charged. Keep this email: it is your proof of booking on the day of the tour.`,
    tour: "Tour", option: "Option", when: "Date", time: "Departure time", who: "People", names: "Travelers",
    conf: "Tangol confirmation", pickup: "Pick-up", pickupTime: "Pick-up time", paid: "Charged", ref: "Travel Puzzle reference",
    policyTitle: "Cancellations and changes",
    policyHours: (h: number) => `You can request a cancellation up to ${h} hours before departure; after that it can no longer be cancelled.`,
    policyNone: "The cancellation deadline depends on the tour; we will confirm it when you write to us.",
    policyHow: "To cancel or change anything, message us on WhatsApp with your reference and we will handle it with the operator.",
    help: "Questions before the tour?",
    waSub: "Tap the button to message us on WhatsApp; your reference is already included.",
    waText: (ref: string) => `Hi Travel Puzzle, I have booking ${ref} and I have a question.`,
    whatsapp: "Message us on WhatsApp", support: "Support",
    myBooking: "My booking", helpShort: "Help", follow: "Follow us", slogan: "We build your trip", footer: "Travel Puzzle México · travelpuzzle.com.mx",
    show: "Show this email (or the confirmation number) to the operator on the day of the tour.",
  },
} as const;

/** Asunto, texto y HTML del voucher. */
// REQ-11325
export function voucherTangol(i: VoucherTangolInput): { subject: string; html: string; text: string } {
  const t = T[i.lang];
  const subject = t.subject(i.ref);
  const names = (i.travellers ?? []).map((p) => `${p.firstName} ${p.lastName}`.trim()).filter(Boolean);
  const rows: [string, string][] = [
    [t.tour, i.tourTitle],
    ...(i.optionName ? [[t.option, i.optionName] as [string, string]] : []),
    [t.when, fechaLarga(i.date, i.lang)],
    ...(i.time ? [[t.time, i.time] as [string, string]] : []),
    [t.who, personas(i)],
    ...(names.length ? [[t.names, names.join(", ")] as [string, string]] : []),
    [t.conf, i.bookingConfirmation],
    ...(i.pickUpLocation ? [[t.pickup, i.pickUpLocation] as [string, string]] : []),
    ...(i.pickUpTime ? [[t.pickupTime, i.pickUpTime] as [string, string]] : []),
    [t.paid, formatMXN(i.centavos)],
    [t.ref, i.ref],
    ...assistanceRows("tangol", i.lang), // REQ-10798
  ];
  const policy = [i.hoursCancelation != null && i.hoursCancelation > 0 ? t.policyHours(i.hoursCancelation) : t.policyNone, t.policyHow];
  const waUrl = whatsappUrl(i.whatsapp, t.waText(i.ref));
  const k = kit();
  const { N9, LINE, SOFT } = UI;
  const table = `<table role="presentation" style="margin-top:16px;width:100%;background:${SOFT};border:1px solid ${LINE};border-radius:12px;padding:10px 16px">${rows
    .map(([a, b]) => `<tr><td style="padding:6px 0;color:${B.muted};font-size:13px;width:150px;vertical-align:top">${esc(a)}</td><td style="padding:6px 0;color:${N9};font-size:14px;font-weight:600">${esc(b)}</td></tr>`)
    .join("")}</table>`;
  // REQ-11339: constancia de contratación con el contrato Profeco, términos y privacidad; la fecha y las personas, en el idioma del voucher.
  const constancia = i.empresa
    ? constanciaContratacion({ ref: i.ref, tripTitle: i.tourTitle, firstName: i.firstName, kind: "total", centavos: i.centavos, logoUrl: i.logoUrl, fecha: fechaLarga(i.date, i.lang), personas: personas(i), empresa: i.empresa, siteUrl: i.siteUrl }, { confirmada: true })
    : null;
  const body = `<tr><td style="padding:26px 26px 0">
${k.status(t.status, UI.GREEN, B.muted)}
<h1 style="margin:8px 0;font-size:24px;line-height:1.2;color:${N9}">${esc(t.hero)}</h1>
<p style="font-size:15px;line-height:1.55;color:${N9};margin:0">${esc(t.intro(i.firstName))}</p>
${table}
<p style="font-size:13px;color:${B.muted};margin:12px 0 0">${esc(t.show)}</p>
<div style="margin-top:18px;padding:14px 16px;border:1px solid ${LINE};border-radius:12px"><p style="margin:0 0 6px;font-weight:700;color:${N9}">${esc(t.policyTitle)}</p>${policy
    .map((p) => `<p style="margin:4px 0;font-size:13px;line-height:1.5;color:${N9}">${esc(p)}</p>`).join("")}</div>
${constancia ? constancia.html : ""}
</td></tr>
${supportCard({ eyebrow: k.eyebrow(t.support), title: t.help, subtitle: t.waSub, waUrl, waLabel: t.whatsapp })}`;
  const html = renderShell({
    lang: i.lang, subject, preheader: `${i.bookingConfirmation} · ${i.tourTitle}`, logoUrl: i.logoUrl, waUrl,
    labels: { myBooking: t.myBooking, help: t.helpShort, follow: t.follow, footer: t.footer, slogan: t.slogan }, body,
  });
  const text = [subject, "", t.intro(i.firstName), "", ...rows.map(([a, b]) => `${a}: ${b}`), "", t.show, "", t.policyTitle, ...policy, ...(constancia ? ["", ...constancia.text] : []), ...(waUrl ? ["", `${t.whatsapp}: ${waUrl}`] : [])].join("\n");
  return { subject, html, text };
}

export interface VoucherRequest {
  ref: string; tripTitle: string; optionName: string | null; date: string; time: string; hotel: string; language: string; firstName: string;
  adults: number; children: number; infants: number;
}

/**
 * Datos del voucher a partir de lo que ya se tiene: la solicitud, lo enviado a Tangol, su respuesta y la tarifa leída
 * antes de reservar (REQ-11300: hora de salida y HoursCancelation). Sin llamadas extra a Tangol.
 */
// REQ-11325
export function voucherDesdeReserva(p: {
  request: VoucherRequest;
  input: MakeBookingInput;
  made: MakeBookingResult | null;
  bookingConfirmation: string;
  centavos: number;
  tarifa: { startTime: string | null; hoursCancelation: number | null } | null;
  marca: { logoUrl: string; siteUrl: string; whatsapp?: string; empresa?: string };
}): VoucherTangolInput {
  const { request: r, input, made } = p;
  const tour = made?.tours.find((x) => !input.tour.optionCode || !x.optionCode || x.optionCode === input.tour.optionCode) ?? made?.tours[0] ?? null;
  const hhmm = (s: string | null | undefined) => (s && /^\d{2}:\d{2}/.test(s) ? s.slice(0, 5) : null);
  return {
    lang: r.language === "en" ? "en" : "es",
    ref: r.ref,
    firstName: r.firstName,
    tourTitle: r.tripTitle || tour?.tourName || "",
    optionName: r.optionName || tour?.optionName || input.tour.optionName || null,
    date: tour?.tourDate || input.tour.date || r.date,
    time: hhmm(r.time) ?? hhmm(p.tarifa?.startTime) ?? hhmm(input.tour.time),
    adults: r.adults, children: r.children, infants: r.infants,
    travellers: input.travellers.map((x) => ({ firstName: x.firstName, lastName: x.lastName })),
    bookingConfirmation: p.bookingConfirmation,
    pickUpLocation: tour?.pickUpLocation?.trim() || r.hotel.trim() || null,
    pickUpTime: hhmm(tour?.pickUpTime),
    centavos: p.centavos,
    hoursCancelation: p.tarifa?.hoursCancelation ?? null,
    logoUrl: p.marca.logoUrl,
    siteUrl: p.marca.siteUrl,
    ...(p.marca.whatsapp ? { whatsapp: p.marca.whatsapp } : {}),
    ...(p.marca.empresa ? { empresa: p.marca.empresa } : {}), // REQ-11339
  };
}
