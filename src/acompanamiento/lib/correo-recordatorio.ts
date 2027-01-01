/**
 * REQ-11356 (frente #1206; auditoría con API, hallazgo 6; referentes 17 y 19): recordatorio por correo de una reserva
 * con API confirmada (Tangol, Big Bus), 48 h antes y la mañana del tour, como el de FREETOUR. Lleva: tour, fecha y
 * hora locales, punto de encuentro con Google Maps (o la recogida), número de confirmación y contacto del operador,
 * qué llevar, política de cancelación, «¿No encuentras a tu guía?» y la ayuda de Travel Puzzle por WhatsApp.
 * Puro: mismo marco visual que los demás correos.
 */
import { ETIQUETA_ITINERARIO } from "@/itinerario/lib/enlace-correo";
import { esc, kit, renderShell, supportCard, whatsappUrl, UI, BOTON_MILA, mensajeMila } from "@/notifications/lib/email-layout"; // REQ-11178
import { BRAND as B } from "@/notifications/lib/brand";
import { assistanceFor } from "@/booking/lib/destination-assistance";
import { contactosHtml, contactosTexto, contactosVoucher, filaOperador, telefonoOperador, telOperadorDe } from "@/booking/lib/contactos-voucher"; // REQ-11191 REQ-11133
import { fechaLarga } from "@/tangol/lib/voucher";
import { reembolsoTotal } from "@/payments/lib/reembolso-total"; // REQ-11403

export type RecordatorioLang = "es" | "en" | "pt" | "fr" | "de" | "it"; // REQ-11539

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
  /** REQ-11789: viaje bajo solicitud: sin «todo el día» ni «tour», y sin afirmar un plazo de cancelación. */
  bajoSolicitud?: boolean;
  /** REQ-11872: teléfono 24 h que el operador dio al confirmar; manda sobre el de su expediente. */
  emergencia?: { telefono: string } | null;
  /** REQ-11789: el puente con el proveedor está encendido: se invita a escribirle por Mila. */
  puente?: boolean;
  logoUrl: string;
  whatsapp?: string;
  /** REQ-12495: enlace privado del itinerario. */
  itinerario?: string | null;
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
  // REQ-11539
  pt: {
    subject: { reminder48: (t: string, r: string) => `Travel Puzzle / Seu tour é daqui a 2 dias · ${t} · ${r}`, dayOf: (t: string, r: string) => `Travel Puzzle / Hoje é o seu tour · ${t} · ${r}` },
    status: { reminder48: "Faltam 2 dias", dayOf: "É hoje" },
    hero: { reminder48: "Seu tour é daqui a 2 dias", dayOf: "Hoje é o seu tour!" },
    intro: (n: string) => `Olá ${n}, aqui está tudo o que você precisa para o dia do tour. Chegue 15 minutos antes.`,
    tour: "Tour", option: "Opção", when: "Data", time: "Horário de saída", allDay: "Válido o dia todo", conf: "Confirmação do operador", ref: "Referência Travel Puzzle",
    meeting: "Ponto de encontro", pickup: "Busca", duration: "Duração", operator: "Operado no destino por", phone: "Telefone do operador (24 h)", maps: "Ver no Google Maps",
    bring: "O que levar", policyTitle: "Cancelamentos",
    policyHours: (h: number) => `Você pode pedir o cancelamento até ${h} horas antes da saída; depois disso não é mais possível cancelar. ${reembolsoTotal("enPlazo", "pt")}`,
    policyNone: "O prazo para cancelar depende do tour; escreva para nós e confirmamos.",
    lost: "Não encontra seu guia?", lostSteps: (tel: string | null) => ["Confira o ponto de encontro e o horário neste e-mail.", ...(tel ? [`Ligue para o operador: ${tel}.`] : []), "Escreva para nós no WhatsApp com sua referência e ajudamos você."],
    calendar: "Adicionar à minha agenda",
    help: "Dúvidas antes do tour?", waSub: "Toque no botão e escreva para a Mila no WhatsApp; sua referência já vai incluída.", whatsapp: BOTON_MILA.pt, support: "Ajuda da Travel Puzzle",
    waText: (r: string, viaje?: string | null) => mensajeMila({ lang: "pt", folio: r, viaje, quiero: "tenho uma dúvida" }),
    labels: { myBooking: "Minha reserva", help: "Ajuda", follow: "Siga-nos", footer: "Travel Puzzle México · travelpuzzle.com.mx", slogan: "Montamos sua viagem" },
  },
  fr: {
    subject: { reminder48: (t: string, r: string) => `Travel Puzzle / Votre visite a lieu dans 2 jours · ${t} · ${r}`, dayOf: (t: string, r: string) => `Travel Puzzle / Votre visite, c'est aujourd'hui · ${t} · ${r}` },
    status: { reminder48: "Plus que 2 jours", dayOf: "C'est aujourd'hui" },
    hero: { reminder48: "Votre visite a lieu dans 2 jours", dayOf: "Votre visite, c'est aujourd'hui !" },
    intro: (n: string) => `Bonjour ${n}, voici tout ce qu'il vous faut pour le jour de la visite. Arrivez 15 minutes en avance.`,
    tour: "Visite", option: "Option", when: "Date", time: "Heure de départ", allDay: "Valable toute la journée", conf: "Confirmation de l'opérateur", ref: "Référence Travel Puzzle",
    meeting: "Point de rendez-vous", pickup: "Prise en charge", duration: "Durée", operator: "Opéré sur place par", phone: "Téléphone de l'opérateur (24 h)", maps: "Voir sur Google Maps",
    bring: "À emporter", policyTitle: "Annulations",
    policyHours: (h: number) => `Vous pouvez demander l'annulation jusqu'à ${h} heures avant le départ ; passé ce délai, elle n'est plus possible. ${reembolsoTotal("enPlazo", "fr")}`,
    policyNone: "Le délai d'annulation dépend de la visite ; écrivez-nous et nous vous le confirmons.",
    lost: "Vous ne trouvez pas votre guide ?", lostSteps: (tel: string | null) => ["Vérifiez le point de rendez-vous et l'heure dans cet e-mail.", ...(tel ? [`Appelez l'opérateur : ${tel}.`] : []), "Écrivez-nous sur WhatsApp avec votre référence et nous vous aidons."],
    calendar: "Ajouter à mon agenda",
    help: "Des questions avant la visite ?", waSub: "Touchez le bouton pour écrire à Mila sur WhatsApp ; votre référence est déjà incluse.", whatsapp: BOTON_MILA.fr, support: "Aide Travel Puzzle",
    waText: (r: string, viaje?: string | null) => mensajeMila({ lang: "fr", folio: r, viaje, quiero: "j'ai une question" }),
    labels: { myBooking: "Ma réservation", help: "Aide", follow: "Suivez-nous", footer: "Travel Puzzle México · travelpuzzle.com.mx", slogan: "Nous construisons votre voyage" },
  },
  de: {
    subject: { reminder48: (t: string, r: string) => `Travel Puzzle / Ihre Tour ist in 2 Tagen · ${t} · ${r}`, dayOf: (t: string, r: string) => `Travel Puzzle / Heute ist Ihre Tour · ${t} · ${r}` },
    status: { reminder48: "Noch 2 Tage", dayOf: "Heute" },
    hero: { reminder48: "Ihre Tour ist in 2 Tagen", dayOf: "Heute ist Ihre Tour!" },
    intro: (n: string) => `Hallo ${n}, hier ist alles, was Sie für den Tag der Tour brauchen. Kommen Sie bitte 15 Minuten früher.`,
    tour: "Tour", option: "Option", when: "Datum", time: "Abfahrtszeit", allDay: "Den ganzen Tag gültig", conf: "Bestätigung des Veranstalters", ref: "Travel-Puzzle-Referenz",
    meeting: "Treffpunkt", pickup: "Abholung", duration: "Dauer", operator: "Vor Ort durchgeführt von", phone: "Telefon des Veranstalters (24 h)", maps: "In Google Maps öffnen",
    bring: "Mitzubringen", policyTitle: "Stornierungen",
    policyHours: (h: number) => `Sie können die Stornierung bis ${h} Stunden vor Abfahrt beantragen; danach ist keine Stornierung mehr möglich. ${reembolsoTotal("enPlazo", "de")}`,
    policyNone: "Die Stornofrist hängt von der Tour ab; schreiben Sie uns, und wir bestätigen sie Ihnen.",
    lost: "Sie finden Ihren Guide nicht?", lostSteps: (tel: string | null) => ["Prüfen Sie Treffpunkt und Uhrzeit in dieser E-Mail.", ...(tel ? [`Rufen Sie den Veranstalter an: ${tel}.`] : []), "Schreiben Sie uns per WhatsApp mit Ihrer Referenz, und wir helfen Ihnen."],
    calendar: "Zu meinem Kalender hinzufügen",
    help: "Fragen vor der Tour?", waSub: "Tippen Sie auf die Schaltfläche, um Mila per WhatsApp zu schreiben; Ihre Referenz ist schon enthalten.", whatsapp: BOTON_MILA.de, support: "Hilfe von Travel Puzzle",
    waText: (r: string, viaje?: string | null) => mensajeMila({ lang: "de", folio: r, viaje, quiero: "ich habe eine Frage" }),
    labels: { myBooking: "Meine Buchung", help: "Hilfe", follow: "Folgen Sie uns", footer: "Travel Puzzle México · travelpuzzle.com.mx", slogan: "Wir planen Ihre Reise" },
  },
  it: {
    subject: { reminder48: (t: string, r: string) => `Travel Puzzle / Il tuo tour è tra 2 giorni · ${t} · ${r}`, dayOf: (t: string, r: string) => `Travel Puzzle / Oggi è il giorno del tuo tour · ${t} · ${r}` },
    status: { reminder48: "Mancano 2 giorni", dayOf: "È oggi" },
    hero: { reminder48: "Il tuo tour è tra 2 giorni", dayOf: "Oggi è il giorno del tuo tour!" },
    intro: (n: string) => `Ciao ${n}, ecco tutto ciò che ti serve per il giorno del tour. Arriva 15 minuti prima.`,
    tour: "Tour", option: "Opzione", when: "Data", time: "Orario di partenza", allDay: "Valido tutto il giorno", conf: "Conferma dell'operatore", ref: "Riferimento Travel Puzzle",
    meeting: "Punto d'incontro", pickup: "Prelievo", duration: "Durata", operator: "Operato in loco da", phone: "Telefono dell'operatore (24 h)", maps: "Apri in Google Maps",
    bring: "Cosa portare", policyTitle: "Cancellazioni",
    policyHours: (h: number) => `Puoi chiedere la cancellazione fino a ${h} ore prima della partenza; dopo non è più possibile cancellare. ${reembolsoTotal("enPlazo", "it")}`,
    policyNone: "Il termine per cancellare dipende dal tour; scrivici e te lo confermiamo.",
    lost: "Non trovi la tua guida?", lostSteps: (tel: string | null) => ["Controlla il punto d'incontro e l'orario in questa e-mail.", ...(tel ? [`Chiama l'operatore: ${tel}.`] : []), "Scrivici su WhatsApp con il tuo riferimento e ti aiutiamo."],
    calendar: "Aggiungi al mio calendario",
    help: "Domande prima del tour?", waSub: "Tocca il pulsante e scrivi a Mila su WhatsApp; il tuo riferimento è già incluso.", whatsapp: BOTON_MILA.it, support: "Aiuto di Travel Puzzle",
    waText: (r: string, viaje?: string | null) => mensajeMila({ lang: "it", folio: r, viaje, quiero: "ho un dubbio" }),
    labels: { myBooking: "La mia prenotazione", help: "Aiuto", follow: "Seguici", footer: "Travel Puzzle México · travelpuzzle.com.mx", slogan: "Costruiamo il tuo viaggio" },
  },
} as const;

// REQ-11789
const EXTRA: Record<RecordatorioLang, { intro: (n: string) => string; puenteTitulo: string; puente: string }> = {
  es: { intro: (n) => `Hola ${n}, hoy empieza tu viaje. Aquí tienes lo que necesitas.`, puenteTitulo: "Tu operador", puente: "Para escribirle a tu operador, mándale tu mensaje a Mila por WhatsApp y ella se lo pasa." },
  en: { intro: (n) => `Hi ${n}, your trip starts today. Here is what you need.`, puenteTitulo: "Your operator", puente: "To write to your operator, send your message to Mila on WhatsApp and she will pass it on." },
  pt: { intro: (n) => `Olá ${n}, sua viagem começa hoje. Aqui está o que você precisa.`, puenteTitulo: "Seu operador", puente: "Para escrever ao seu operador, envie sua mensagem à Mila pelo WhatsApp e ela a repassa." },
  fr: { intro: (n) => `Bonjour ${n}, votre voyage commence aujourd'hui. Voici l'essentiel.`, puenteTitulo: "Votre opérateur", puente: "Pour écrire à votre opérateur, envoyez votre message à Mila sur WhatsApp et elle le lui transmet." },
  de: { intro: (n) => `Hallo ${n}, heute beginnt Ihre Reise. Hier ist alles Wichtige.`, puenteTitulo: "Ihr Veranstalter", puente: "Um Ihrem Veranstalter zu schreiben, senden Sie Mila Ihre Nachricht per WhatsApp; sie leitet sie weiter." },
  it: { intro: (n) => `Ciao ${n}, oggi inizia il tuo viaggio. Ecco cosa ti serve.`, puenteTitulo: "Il tuo operatore", puente: "Per scrivere al tuo operatore, manda il messaggio a Mila su WhatsApp e lei glielo inoltra." },
};

/** Asunto, HTML y texto del recordatorio. */
// REQ-11356
export function correoRecordatorio(i: RecordatorioInput): { subject: string; html: string; text: string } {
  const t = T[i.lang];
  const a = assistanceFor(i.proveedor);
  const operador = a?.operator ?? i.operador?.trim() ?? null;
  const telOp = telOperadorDe(i.emergencia) ?? telefonoOperador(i.proveedor); // REQ-11191: asistencia autorizada o expediente
  const tel = telOp?.telefono ?? null;
  const subject = t.subject[i.variante](i.tourTitle, i.ref);
  const rows: [string, string][] = [
    [t.tour, i.tourTitle],
    ...(i.optionName ? [[t.option, i.optionName] as [string, string]] : []),
    [t.when, fechaLarga(i.fecha, i.lang)],
    ...(i.hora || !i.bajoSolicitud ? [[t.time, i.hora ?? t.allDay] as [string, string]] : []),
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
  const x = EXTRA[i.lang];
  const intro = i.bajoSolicitud ? x.intro(i.firstName) : t.intro(i.firstName);
  const cal = i.calendario && /^https:\/\//.test(i.calendario.google) ? i.calendario : null;
  const waUrl = whatsappUrl(i.whatsapp, t.waText(i.ref, i.tourTitle));
  const k = kit();
  const { N9, LINE, SOFT } = UI;
  const caja = (titulo: string, lineas: string[]) =>
    `<div style="margin-top:14px;padding:14px 16px;border:1px solid ${LINE};border-radius:12px"><p style="margin:0 0 6px;font-weight:700;color:${N9}">${esc(titulo)}</p>${lineas.map((x) => `<p style="margin:3px 0;font-size:13px;line-height:1.5;color:${N9}">${esc(x)}</p>`).join("")}</div>`;
  const body = `<tr><td style="padding:26px 26px 0">
${k.status(t.status[i.variante], UI.GREEN, B.muted)}
<h1 style="margin:8px 0;font-size:24px;line-height:1.2;color:${N9}">${esc(t.hero[i.variante])}</h1>
<p style="font-size:15px;line-height:1.55;color:${N9};margin:0">${esc(intro)}</p>
<table role="presentation" style="margin-top:16px;width:100%;background:${SOFT};border:1px solid ${LINE};border-radius:12px;padding:10px 16px">${rows
    .map(([x, y]) => `<tr><td style="padding:6px 0;color:${B.muted};font-size:13px;width:150px;vertical-align:top">${esc(x)}</td><td style="padding:6px 0;color:${N9};font-size:14px;font-weight:600">${esc(y)}</td></tr>`).join("")}</table>
${maps ? `<p style="margin:12px 0 0"><a href="${esc(maps)}" style="font-size:14px;font-weight:700;color:${B.lightBlue};text-decoration:none">${esc(t.maps)} →</a></p>` : ""}
${i.itinerario ? `<div style="margin-top:14px">${k.ghost(i.itinerario, ETIQUETA_ITINERARIO[i.lang])}</div>` : ""}
${llevar.length ? caja(t.bring, llevar.map((x) => `· ${x}`)) : ""}
${i.bajoSolicitud ? "" : caja(t.policyTitle, [policy])}
${contactosHtml(contactos)}
${i.puente ? caja(x.puenteTitulo, [x.puente]) : ""}
${caja(t.lost, pasos.map((p, n) => `${n + 1}. ${p}`))}
${cal ? `<div style="margin-top:14px">${k.ghost(cal.google, "Google Calendar +")} ${k.ghost(cal.outlook, "Outlook +")}<div style="font-size:12px;color:${B.muted};margin-top:6px">${esc(t.calendar)}</div></div>` : ""}
</td></tr>
${supportCard({ eyebrow: k.eyebrow(t.support), title: t.help, subtitle: t.waSub, waUrl, waLabel: t.whatsapp })}`;
  const html = renderShell({ lang: i.lang, subject, preheader: `${t.hero[i.variante]} · ${i.tourTitle}`, logoUrl: i.logoUrl, waUrl, labels: t.labels, body });
  const text = [
    subject, "", intro, "", ...rows.map(([x, y]) => `${x}: ${y}`),
    ...(maps ? [`${t.maps}: ${maps}`] : []),
    ...(i.itinerario ? [`${ETIQUETA_ITINERARIO[i.lang]}: ${i.itinerario}`] : []), // REQ-12495
    ...(llevar.length ? ["", `${t.bring}:`, ...llevar.map((x) => `- ${x}`)] : []),
    ...(i.bajoSolicitud ? [] : ["", t.policyTitle, policy]), "", ...contactosTexto(contactos), ...(i.puente ? ["", x.puente] : []), "", t.lost, ...pasos.map((p, n) => `${n + 1}. ${p}`),
    ...(cal ? ["", `${t.calendar}: ${cal.google}`] : []),
    ...(waUrl ? ["", `${t.whatsapp}: ${waUrl}`] : []),
  ].join("\n");
  return { subject, html, text };
}
