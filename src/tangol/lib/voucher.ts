/**
 * REQ-11325 (plan de reservas de Tangol, REQ-10564; G4) · Voucher de Tangol para el cliente, cuando Tangol confirmó y
 * ya se cobró. Puro: arma asunto, texto y HTML con la marca de los correos de pagos. Solo lo que le corresponde al
 * pasajero: tour, fecha y hora, opción, personas, número de confirmación de Tangol, recogida, lo cobrado en MXN, el
 * plazo de cancelación (`HoursCancelation` de las tarifas, si se tiene) y a quién escribir. Nunca neto, comisión ni
 * ResellerId (REQ-1543). Operador y asistencia en destino: REQ-10798; desde REQ-11191, dos bloques de contacto (Travel
 * Puzzle para la reserva; el operador el día del tour) y el operador con el literal del dictamen (REQ-11133). Idioma: el de la compra en los 6 idiomas del sitio (REQ-11538; antes es/en).
 */
import { horaSalida } from "@/tangol/lib/hora"; // REQ-12392
import { esc, kit, renderShell, supportCard, whatsappUrl, UI, BOTON_MILA, mensajeMila } from "@/notifications/lib/email-layout"; // REQ-11178
import { BRAND as B } from "@/notifications/lib/brand";
import { assistanceFor } from "@/booking/lib/destination-assistance";
import { contactosHtml, contactosTexto, contactosVoucher, filaOperador, telefonoOperador } from "@/booking/lib/contactos-voucher"; // REQ-11191 REQ-11133
import { constanciaContratacion, montoConMoneda } from "@/payments/lib/email";
import { reembolsoTotal } from "@/payments/lib/reembolso-total"; // REQ-11403
import { politicaTangol } from "./cancelacion-respaldo"; // REQ-11835
import { policyLines } from "@/trips/lib/cancel-policy";
import { tripCopy } from "@/trips/lib/copy";
import type { MakeBookingInput, MakeBookingResult } from "./booking";
import { transferFromDescription } from "./option-transfer";
import type { DetalleTour } from "@/acompanamiento/lib/detalle";
import { longDayIn } from "@/cart/lib/copy"; // REQ-11538
import { idiomaCompra } from "@/i18n/lib/locales"; // REQ-11537
import { strictestHours } from "@/ficha/lib/cancellation"; // REQ-11725

export type VoucherLang = "es" | "en" | "pt" | "fr" | "de" | "it"; // REQ-11538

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
  /** REQ-11458 (PO, 17 dic 2026): monto en la moneda del proveedor («Equivale a $45 USD» junto a los pesos). */
  original?: { amount: number; currency: string } | null;
  /** HoursCancelation de la opción; null = no se afirma plazo. */
  hoursCancelation: number | null;
  /** REQ-11835: la política escrita cuando el tour no tiene cancelación sin cargo (no reembolsable o parcial). */
  politica?: string | null;
  logoUrl: string;
  siteUrl: string;
  whatsapp?: string;
  /** REQ-11357: punto de encuentro (si no hay recogida), Maps, duración, idioma y qué llevar, de la ficha. Opcional. */
  detalle?: VoucherDetalle | null;
  /** REQ-11358: enlaces «Agregar a mi calendario» (Google y Outlook); el .ics va como adjunto. Opcional. */
  calendario?: { google: string; outlook: string } | null;
  /** REQ-11364: idioma que pidió el cliente cuando no hay voucher en ese idioma (pt, fr, de, it). */
  idiomaPedido?: string | null;
  /**
   * REQ-11339: datos de la agencia (primer párrafo de /terminos) para la constancia de contratación (NOM-010-TUR,
   * REQ-3523) con el contrato de adhesión Profeco (REQ-11242), términos y aviso de privacidad. Sin ella, no sale el bloque.
   */
  empresa?: string;
}

/** REQ-11357: lo que el voucher toma de la ficha. */
export interface VoucherDetalle {
  puntoEncuentro: string | null;
  mapsUrl: string | null;
  duracion: string | null;
  idiomas: string | null;
  queLlevar: string[];
}

/** REQ-11364: la línea «Este comprobante está disponible en español e inglés», en el idioma que pidió el cliente. */
const SOLO_ES_EN: Record<string, string> = {
  pt: "Este comprovante está disponível em espanhol e inglês.",
  fr: "Ce justificatif est disponible en espagnol et en anglais.",
  de: "Dieser Beleg ist auf Spanisch und Englisch verfügbar.",
  it: "Questa ricevuta è disponibile in spagnolo e in inglese.",
};

/** REQ-11364: la línea en el idioma pedido (y en español); null si el idioma tiene voucher propio (es, en). */
// REQ-11364
export function avisoIdiomaVoucher(idioma: string | null | undefined): string | null {
  const l = (idioma ?? "").trim().toLowerCase().slice(0, 2);
  const linea = SOLO_ES_EN[l];
  return linea ? `${linea} · Este comprobante está disponible en español e inglés.` : null;
}

/** Fecha larga sin `Intl` (render determinista, INC-001). Si no es AAAA-MM-DD, devuelve el texto tal cual. */
// REQ-11325
export function fechaLarga(iso: string, lang: VoucherLang): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  return longDayIn(`${m[1]}-${m[2]}-${m[3]}`, lang); // REQ-11538: la misma tabla de 6 idiomas del carrito
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// REQ-11538
const PERSONAS: Record<VoucherLang, { a: string[]; c: string[]; i: string[] }> = {
  es: { a: ["adulto", "adultos"], c: ["niño", "niños"], i: ["bebé", "bebés"] },
  en: { a: ["adult", "adults"], c: ["child", "children"], i: ["infant", "infants"] },
  pt: { a: ["adulto", "adultos"], c: ["criança", "crianças"], i: ["bebê", "bebês"] },
  fr: { a: ["adulte", "adultes"], c: ["enfant", "enfants"], i: ["bébé", "bébés"] },
  de: { a: ["Erwachsener", "Erwachsene"], c: ["Kind", "Kinder"], i: ["Kleinkind", "Kleinkinder"] },
  it: { a: ["adulto", "adulti"], c: ["bambino", "bambini"], i: ["neonato", "neonati"] },
};

/** «2 adultos, 1 niño» en el idioma de la compra (voucher de Tangol, boleto de Big Bus, Mi cuenta). */
// REQ-11538
export function personasEn(lang: VoucherLang, adults: number, children: number, infants: number): string {
  const t = PERSONAS[lang] ?? PERSONAS.es;
  return [[adults, t.a], [children, t.c], [infants, t.i]].filter(([n]) => (n as number) > 0).map(([n, w]) => plural(n as number, (w as string[])[0], (w as string[])[1])).join(", ");
}

function personas(i: VoucherTangolInput): string {
  return personasEn(i.lang, i.adults, i.children, i.infants);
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
    policyHours: (h: number) => `Puedes pedir la cancelación hasta ${h} horas antes de la salida; pasado ese plazo ya no se puede cancelar. ${reembolsoTotal("enPlazo", "es")}`, // REQ-11403
    policyNone: "El plazo para cancelar depende del tour; te lo confirmamos al momento.",
    policyHow: "Para cancelar o cambiar algo, escríbenos por WhatsApp con tu folio y lo gestionamos con el operador.",
    help: "¿Dudas antes del tour?",
    waSub: "Toca el botón y escríbele a Mila por WhatsApp; ya lleva tu folio.",
    waText: (ref: string, viaje?: string | null) => mensajeMila({ lang: "es", folio: ref, viaje, quiero: "tengo una duda" }), // REQ-11178
    whatsapp: BOTON_MILA.es /* REQ-11178; LEGACY: «Escríbenos por WhatsApp» */, support: "Soporte",
    myBooking: "Mi reserva", helpShort: "Ayuda", follow: "Síguenos", slogan: "Te armamos tu viaje", footer: "Travel Puzzle México · travelpuzzle.com.mx",
    show: "Presenta este correo (o el número de confirmación) al operador el día del tour.",
    meeting: "Punto de encuentro", maps: "Ver en Google Maps", duration: "Duración", tourLang: "Idioma del tour", bring: "Qué llevar",
    calendar: "Agregar a mi calendario", calendarNote: "También va adjunto el archivo de calendario (.ics).",
  },
  en: {
    subject: (ref: string) => `Travel Puzzle / Your booking is confirmed · ${ref}`,
    status: "Booking confirmed",
    hero: "Your booking is confirmed!",
    intro: (n: string) => `Hi ${n}, Tangol Tours confirmed your spot and your card has been charged. Keep this email: it is your proof of booking on the day of the tour.`,
    tour: "Tour", option: "Option", when: "Date", time: "Departure time", who: "People", names: "Travelers",
    conf: "Tangol confirmation", pickup: "Pick-up", pickupTime: "Pick-up time", paid: "Charged", ref: "Travel Puzzle reference",
    policyTitle: "Cancellations and changes",
    policyHours: (h: number) => `You can request a cancellation up to ${h} hours before departure; after that it can no longer be cancelled. ${reembolsoTotal("enPlazo", "en")}`, // REQ-11403
    policyNone: "The cancellation deadline depends on the tour; we will confirm it when you write to us.",
    policyHow: "To cancel or change anything, message us on WhatsApp with your reference and we will handle it with the operator.",
    help: "Questions before the tour?",
    waSub: "Tap the button to message Mila on WhatsApp; your reference is already included.",
    waText: (ref: string, viaje?: string | null) => mensajeMila({ lang: "en", folio: ref, viaje, quiero: "I have a question" }), // REQ-11178
    whatsapp: BOTON_MILA.en /* REQ-11178 */, support: "Support",
    myBooking: "My booking", helpShort: "Help", follow: "Follow us", slogan: "We build your trip", footer: "Travel Puzzle México · travelpuzzle.com.mx",
    show: "Show this email (or the confirmation number) to the operator on the day of the tour.",
    meeting: "Meeting point", maps: "Open in Google Maps", duration: "Duration", tourLang: "Tour language", bring: "What to bring",
    calendar: "Add to my calendar", calendarNote: "The calendar file (.ics) is also attached.",
  },
  // REQ-11538
  pt: {
    subject: (ref: string) => `Travel Puzzle / Sua reserva está confirmada · ${ref}`,
    status: "Reserva confirmada",
    hero: "Sua reserva está confirmada!",
    intro: (n: string) => `Olá ${n}, a Tangol Tours confirmou sua vaga e a cobrança já foi feita no seu cartão. Guarde este e-mail: é o seu comprovante para o dia do tour.`,
    tour: "Tour", option: "Opção", when: "Data", time: "Horário de saída", who: "Pessoas", names: "Viajantes",
    conf: "Confirmação da Tangol", pickup: "Busca", pickupTime: "Horário da busca", paid: "Cobrado", ref: "Referência Travel Puzzle",
    policyTitle: "Cancelamentos e alterações",
    policyHours: (h: number) => `Você pode pedir o cancelamento até ${h} horas antes da saída; depois desse prazo não é mais possível cancelar. ${reembolsoTotal("enPlazo", "pt")}`,
    policyNone: "O prazo para cancelar depende do tour; confirmamos quando você nos escrever.",
    policyHow: "Para cancelar ou alterar algo, escreva para nós no WhatsApp com sua referência e cuidamos disso com o operador.",
    help: "Dúvidas antes do tour?",
    waSub: "Toque no botão e escreva para a Mila no WhatsApp; sua referência já vai incluída.",
    waText: (ref: string, viaje?: string | null) => mensajeMila({ lang: "pt", folio: ref, viaje, quiero: "tenho uma dúvida" }),
    whatsapp: BOTON_MILA.pt, support: "Suporte",
    myBooking: "Minha reserva", helpShort: "Ajuda", follow: "Siga-nos", slogan: "Montamos sua viagem", footer: "Travel Puzzle México · travelpuzzle.com.mx",
    show: "Apresente este e-mail (ou o número de confirmação) ao operador no dia do tour.",
    meeting: "Ponto de encontro", maps: "Ver no Google Maps", duration: "Duração", tourLang: "Idioma do tour", bring: "O que levar",
    calendar: "Adicionar à minha agenda", calendarNote: "O arquivo de calendário (.ics) também vai anexado.",
  },
  fr: {
    subject: (ref: string) => `Travel Puzzle / Votre réservation est confirmée · ${ref}`,
    status: "Réservation confirmée",
    hero: "Votre réservation est confirmée !",
    intro: (n: string) => `Bonjour ${n}, Tangol Tours a confirmé votre place et votre carte a été débitée. Conservez cet e-mail : c'est votre justificatif le jour de la visite.`,
    tour: "Visite", option: "Option", when: "Date", time: "Heure de départ", who: "Personnes", names: "Voyageurs",
    conf: "Confirmation Tangol", pickup: "Prise en charge", pickupTime: "Heure de prise en charge", paid: "Débité", ref: "Référence Travel Puzzle",
    policyTitle: "Annulations et modifications",
    policyHours: (h: number) => `Vous pouvez demander l'annulation jusqu'à ${h} heures avant le départ ; passé ce délai, elle n'est plus possible. ${reembolsoTotal("enPlazo", "fr")}`,
    policyNone: "Le délai d'annulation dépend de la visite ; nous vous le confirmons quand vous nous écrivez.",
    policyHow: "Pour annuler ou modifier quoi que ce soit, écrivez-nous sur WhatsApp avec votre référence et nous nous en chargeons avec l'opérateur.",
    help: "Des questions avant la visite ?",
    waSub: "Touchez le bouton pour écrire à Mila sur WhatsApp ; votre référence est déjà incluse.",
    waText: (ref: string, viaje?: string | null) => mensajeMila({ lang: "fr", folio: ref, viaje, quiero: "j'ai une question" }),
    whatsapp: BOTON_MILA.fr, support: "Assistance",
    myBooking: "Ma réservation", helpShort: "Aide", follow: "Suivez-nous", slogan: "Nous construisons votre voyage", footer: "Travel Puzzle México · travelpuzzle.com.mx",
    show: "Présentez cet e-mail (ou le numéro de confirmation) à l'opérateur le jour de la visite.",
    meeting: "Point de rendez-vous", maps: "Voir sur Google Maps", duration: "Durée", tourLang: "Langue de la visite", bring: "À emporter",
    calendar: "Ajouter à mon agenda", calendarNote: "Le fichier de calendrier (.ics) est aussi joint.",
  },
  de: {
    subject: (ref: string) => `Travel Puzzle / Ihre Buchung ist bestätigt · ${ref}`,
    status: "Buchung bestätigt",
    hero: "Ihre Buchung ist bestätigt!",
    intro: (n: string) => `Hallo ${n}, Tangol Tours hat Ihren Platz bestätigt und Ihre Karte wurde belastet. Bewahren Sie diese E-Mail auf: Sie ist Ihr Buchungsnachweis am Tag der Tour.`,
    tour: "Tour", option: "Option", when: "Datum", time: "Abfahrtszeit", who: "Personen", names: "Reisende",
    conf: "Tangol-Bestätigung", pickup: "Abholung", pickupTime: "Abholzeit", paid: "Belastet", ref: "Travel-Puzzle-Referenz",
    policyTitle: "Stornierungen und Änderungen",
    policyHours: (h: number) => `Sie können die Stornierung bis ${h} Stunden vor Abfahrt beantragen; danach ist keine Stornierung mehr möglich. ${reembolsoTotal("enPlazo", "de")}`,
    policyNone: "Die Stornofrist hängt von der Tour ab; wir bestätigen sie Ihnen, wenn Sie uns schreiben.",
    policyHow: "Um etwas zu stornieren oder zu ändern, schreiben Sie uns per WhatsApp mit Ihrer Referenz, und wir klären es mit dem Veranstalter.",
    help: "Fragen vor der Tour?",
    waSub: "Tippen Sie auf die Schaltfläche, um Mila per WhatsApp zu schreiben; Ihre Referenz ist schon enthalten.",
    waText: (ref: string, viaje?: string | null) => mensajeMila({ lang: "de", folio: ref, viaje, quiero: "ich habe eine Frage" }),
    whatsapp: BOTON_MILA.de, support: "Support",
    myBooking: "Meine Buchung", helpShort: "Hilfe", follow: "Folgen Sie uns", slogan: "Wir planen Ihre Reise", footer: "Travel Puzzle México · travelpuzzle.com.mx",
    show: "Zeigen Sie diese E-Mail (oder die Bestätigungsnummer) am Tag der Tour dem Veranstalter.",
    meeting: "Treffpunkt", maps: "In Google Maps öffnen", duration: "Dauer", tourLang: "Sprache der Tour", bring: "Mitzubringen",
    calendar: "Zu meinem Kalender hinzufügen", calendarNote: "Die Kalenderdatei (.ics) ist ebenfalls angehängt.",
  },
  it: {
    subject: (ref: string) => `Travel Puzzle / La tua prenotazione è confermata · ${ref}`,
    status: "Prenotazione confermata",
    hero: "La tua prenotazione è confermata!",
    intro: (n: string) => `Ciao ${n}, Tangol Tours ha confermato il tuo posto e l'addebito sulla tua carta è stato effettuato. Conserva questa e-mail: è la tua ricevuta per il giorno del tour.`,
    tour: "Tour", option: "Opzione", when: "Data", time: "Orario di partenza", who: "Persone", names: "Viaggiatori",
    conf: "Conferma Tangol", pickup: "Prelievo", pickupTime: "Orario del prelievo", paid: "Addebitato", ref: "Riferimento Travel Puzzle",
    policyTitle: "Cancellazioni e modifiche",
    policyHours: (h: number) => `Puoi chiedere la cancellazione fino a ${h} ore prima della partenza; dopo questo termine non è più possibile cancellare. ${reembolsoTotal("enPlazo", "it")}`,
    policyNone: "Il termine per cancellare dipende dal tour; te lo confermiamo quando ci scrivi.",
    policyHow: "Per cancellare o modificare qualcosa, scrivici su WhatsApp con il tuo riferimento e lo gestiamo con l'operatore.",
    help: "Domande prima del tour?",
    waSub: "Tocca il pulsante e scrivi a Mila su WhatsApp; il tuo riferimento è già incluso.",
    waText: (ref: string, viaje?: string | null) => mensajeMila({ lang: "it", folio: ref, viaje, quiero: "ho un dubbio" }),
    whatsapp: BOTON_MILA.it, support: "Assistenza",
    myBooking: "La mia prenotazione", helpShort: "Aiuto", follow: "Seguici", slogan: "Costruiamo il tuo viaggio", footer: "Travel Puzzle México · travelpuzzle.com.mx",
    show: "Mostra questa e-mail (o il numero di conferma) all'operatore il giorno del tour.",
    meeting: "Punto d'incontro", maps: "Apri in Google Maps", duration: "Durata", tourLang: "Lingua del tour", bring: "Cosa portare",
    calendar: "Aggiungi al mio calendario", calendarNote: "In allegato trovi anche il file del calendario (.ics).",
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
    // REQ-11357: sin recogida, el punto de encuentro de la ficha; además duración e idioma.
    ...(!i.pickUpLocation && i.detalle?.puntoEncuentro ? [[t.meeting, i.detalle.puntoEncuentro] as [string, string]] : []),
    ...(i.detalle?.duracion ? [[t.duration, i.detalle.duracion] as [string, string]] : []),
    ...(i.detalle?.idiomas ? [[t.tourLang, i.detalle.idiomas] as [string, string]] : []),
    [t.paid, montoConMoneda(i, i.lang) /* REQ-11458 */],
    [t.ref, i.ref],
    ...filaOperador(assistanceFor("tangol")?.operator ?? "Tangol Tours", i.lang), // REQ-11133 (antes assistanceRows, REQ-10798)
  ];
  // REQ-11191: primero Travel Puzzle (reserva), después el teléfono del operador junto al punto (el día del tour).
  const contactos = contactosVoucher({
    lang: i.lang, whatsapp: i.whatsapp, operador: assistanceFor("tangol")?.operator ?? "Tangol Tours", telefonoOperador: telefonoOperador("tangol"),
    puntoEncuentro: i.pickUpLocation ?? i.detalle?.puntoEncuentro ?? null, recogida: !!i.pickUpLocation,
  });
  // REQ-11357 · REQ-11358 · REQ-11364: Maps, qué llevar, calendario y aviso de idioma.
  const maps = !i.pickUpLocation && i.detalle?.puntoEncuentro && i.detalle.mapsUrl && /^https:\/\//.test(i.detalle.mapsUrl) ? i.detalle.mapsUrl : null;
  const llevar = (i.detalle?.queLlevar ?? []).filter(Boolean);
  const cal = i.calendario && /^https:\/\//.test(i.calendario.google) && /^https:\/\//.test(i.calendario.outlook) ? i.calendario : null;
  const idiomaAviso = avisoIdiomaVoucher(i.idiomaPedido);
  const policy = [i.hoursCancelation != null && i.hoursCancelation > 0 ? t.policyHours(i.hoursCancelation) : i.politica ?? t.policyNone, t.policyHow];
  const waUrl = whatsappUrl(i.whatsapp, t.waText(i.ref, i.tourTitle));
  const k = kit();
  const { N9, LINE, SOFT } = UI;
  const table = `<table role="presentation" style="margin-top:16px;width:100%;background:${SOFT};border:1px solid ${LINE};border-radius:12px;padding:10px 16px">${rows
    .map(([a, b]) => `<tr><td style="padding:6px 0;color:${B.muted};font-size:13px;width:150px;vertical-align:top">${esc(a)}</td><td style="padding:6px 0;color:${N9};font-size:14px;font-weight:600">${esc(b)}</td></tr>`)
    .join("")}</table>`;
  // REQ-11339: constancia de contratación con el contrato Profeco, términos y privacidad; la fecha y las personas, en el idioma del voucher.
  const constancia = i.empresa
    ? constanciaContratacion({ ref: i.ref, tripTitle: i.tourTitle, firstName: i.firstName, kind: "total", centavos: i.centavos, original: i.original ?? null /* REQ-11458 */, logoUrl: i.logoUrl, fecha: fechaLarga(i.date, i.lang), personas: personas(i), empresa: i.empresa, siteUrl: i.siteUrl }, { confirmada: true })
    : null;
  const body = `<tr><td style="padding:26px 26px 0">
${k.status(t.status, UI.GREEN, B.muted)}
<h1 style="margin:8px 0;font-size:24px;line-height:1.2;color:${N9}">${esc(t.hero)}</h1>
<p style="font-size:15px;line-height:1.55;color:${N9};margin:0">${esc(t.intro(i.firstName))}</p>
${idiomaAviso ? `<p data-aviso-idioma style="font-size:13px;color:${N9};margin:12px 0 0;padding:8px 12px;border:1px solid ${LINE};border-radius:10px">${esc(idiomaAviso)}</p>` : ""}
${table}
${maps ? `<p style="margin:12px 0 0"><a href="${esc(maps)}" style="font-size:14px;font-weight:700;color:${B.lightBlue};text-decoration:none">${esc(t.maps)} →</a></p>` : ""}
${llevar.length ? `<div style="margin-top:14px;padding:14px 16px;border:1px solid ${LINE};border-radius:12px"><p style="margin:0 0 6px;font-weight:700;color:${N9}">${esc(t.bring)}</p>${llevar.map((x) => `<p style="margin:2px 0;font-size:13px;line-height:1.5;color:${N9}">· ${esc(x)}</p>`).join("")}</div>` : ""}
${cal ? `<div style="margin-top:14px">${k.ghost(cal.google, "Google Calendar +")} ${k.ghost(cal.outlook, "Outlook +")}<div style="font-size:12px;color:${B.muted};margin-top:6px">${esc(t.calendar)} · ${esc(t.calendarNote)}</div></div>` : ""}
<p style="font-size:13px;color:${B.muted};margin:12px 0 0">${esc(t.show)}</p>
<div style="margin-top:18px;padding:14px 16px;border:1px solid ${LINE};border-radius:12px"><p style="margin:0 0 6px;font-weight:700;color:${N9}">${esc(t.policyTitle)}</p>${policy
    .map((p) => `<p style="margin:4px 0;font-size:13px;line-height:1.5;color:${N9}">${esc(p)}</p>`).join("")}</div>
${contactosHtml(contactos)}
${constancia ? constancia.html : ""}
</td></tr>
${supportCard({ eyebrow: k.eyebrow(t.support), title: t.help, subtitle: t.waSub, waUrl, waLabel: t.whatsapp })}`;
  const html = renderShell({
    lang: i.lang, subject, preheader: `${i.bookingConfirmation} · ${i.tourTitle}`, logoUrl: i.logoUrl, waUrl,
    labels: { myBooking: t.myBooking, help: t.helpShort, follow: t.follow, footer: t.footer, slogan: t.slogan }, body,
  });
  const text = [subject, "", ...(idiomaAviso ? [idiomaAviso, ""] : []), t.intro(i.firstName), "", ...rows.map(([a, b]) => `${a}: ${b}`),
    ...(maps ? [`${t.maps}: ${maps}`] : []), ...(llevar.length ? ["", `${t.bring}:`, ...llevar.map((x) => `- ${x}`)] : []),
    ...(cal ? ["", `${t.calendar}: ${cal.google}`] : []), "", t.show, "", t.policyTitle, ...policy, "", ...contactosTexto(contactos), ...(constancia ? ["", ...constancia.text] : []), ...(waUrl ? ["", `${t.whatsapp}: ${waUrl}`] : [])].join("\n");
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
  /** REQ-11458 */
  original?: { amount: number; currency: string } | null;
  tarifa: { startTime: string | null; hoursCancelation: number | null } | null;
  marca: { logoUrl: string; siteUrl: string; whatsapp?: string; empresa?: string };
  /** REQ-11357: datos de la ficha del tour (punto de encuentro, duración, idioma, qué llevar). Opcional. */
  detalle?: DetalleTour | null;
  /** REQ-11358: enlaces «Agregar a mi calendario». Opcional. */
  calendario?: { google: string; outlook: string } | null;
}): VoucherTangolInput {
  const { request: r, input, made } = p;
  const tour = made?.tours.find((x) => !input.tour.optionCode || !x.optionCode || x.optionCode === input.tour.optionCode) ?? made?.tours[0] ?? null;
  const hhmm = (s: string | null | undefined) => (s && /^\d{2}:\d{2}/.test(s) ? s.slice(0, 5) : null);
  const lang = idiomaCompra(r.language); // REQ-11537
  const nota = politicaTangol(input.tour.tourId); // REQ-11835
  return {
    lang,
    ref: r.ref,
    firstName: r.firstName,
    tourTitle: r.tripTitle || tour?.tourName || "",
    optionName: r.optionName || tour?.optionName || input.tour.optionName || null,
    date: tour?.tourDate || input.tour.date || r.date,
    time: horaSalida(hhmm(r.time)) ?? horaSalida(hhmm(p.tarifa?.startTime)) ?? horaSalida(hhmm(input.tour.time)),
    adults: r.adults, children: r.children, infants: r.infants,
    travellers: input.travellers.map((x) => ({ firstName: x.firstName, lastName: x.lastName })),
    bookingConfirmation: p.bookingConfirmation,
    pickUpLocation: recogidaDelVoucher(tour?.pickUpLocation, r.hotel, r.optionName || tour?.optionName || input.tour.optionName || null, p.detalle?.recogida ?? null),
    pickUpTime: hhmm(tour?.pickUpTime),
    centavos: p.centavos,
    ...(p.original ? { original: p.original } : {}), // REQ-11458
    hoursCancelation: strictestHours(p.tarifa?.hoursCancelation, p.detalle?.horasCancelacion), // REQ-11725
    politica: nota && policyLines(nota, tripCopy(lang), lang).join(" "), // REQ-11835
    logoUrl: p.marca.logoUrl,
    siteUrl: p.marca.siteUrl,
    ...(p.marca.whatsapp ? { whatsapp: p.marca.whatsapp } : {}),
    // REQ-11357 · REQ-11358 · REQ-11364
    ...(p.detalle ? { detalle: { puntoEncuentro: p.detalle.puntoEncuentro, mapsUrl: p.detalle.mapsUrl, duracion: p.detalle.duracion, idiomas: p.detalle.idiomas, queLlevar: p.detalle.queLlevar } } : {}),
    ...(p.calendario ? { calendario: p.calendario } : {}),
    // REQ-11538: el voucher ya sale en el idioma de la compra; `idiomaPedido` (aviso «solo es/en» de REQ-11364) queda sin uso.
    ...(p.marca.empresa ? { empresa: p.marca.empresa } : {}), // REQ-11339
  };
}

/**
 * REQ-11357: recogida del voucher. Lo que diga Tangol manda; el hotel del cliente solo cuenta como recogida si la
 * opción incluye traslado (o no se sabe). Una opción «sin traslado» ya no pinta el hotel como recogida: el voucher
 * muestra entonces el punto de encuentro de la ficha.
 */
// REQ-11357
export function recogidaDelVoucher(deTangol: string | null | undefined, hotel: string, opcion: string | null, recogidaFicha: boolean | null): string | null {
  const t = deTangol?.trim();
  if (t) return t;
  const traslado = recogidaFicha ?? transferFromDescription(opcion);
  return traslado === false ? null : hotel.trim() || null;
}
