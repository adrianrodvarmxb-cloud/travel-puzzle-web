/**
 * REQ-10642 (voucher de la reserva) y REQ-300 (revisión contra referentes, PO 17-12-2026: «Todo, también el idioma»).
 * Lo que GetYourGuide y Civitatis muestran en «Mi reserva» y nos faltaba: el voucher, «Antes de ir» (con la propina
 * del free tour) y «¿No encuentras a tu guía?», que lleva a Mila (REQ-10622: el cliente habla con el proveedor por
 * medio de Mila; nunca el teléfono del operador en la página). Puro: sin `Intl`, sin reloj, sin I/O (INC-001).
 * Los textos salen en los 6 idiomas del sitio; el mensaje prellenado para Mila va en español o inglés (lo lee Mila,
 * que contesta en el idioma del cliente).
 */
import { mensajeMila } from "@/notifications/lib/email-layout";

export const RESERVA_LANGS = ["es", "en", "pt", "fr", "it", "de"] as const;
export type ReservaLang = (typeof RESERVA_LANGS)[number];

// REQ-10642
export const reservaLang = (lang: string | null | undefined): ReservaLang =>
  ((RESERVA_LANGS as readonly string[]).includes(lang ?? "") ? (lang as ReservaLang) : "es");

interface Extras {
  voucherTitle: string; voucherText: string; voucherBtn: string;
  beforeTitle: string; early: string; keepRef: string; tip: string;
  guideTitle: string; guideStep1: string; guideStep2: string; guideBtn: string;
}

const EXTRAS: Record<ReservaLang, Extras> = {
  es: {
    voucherTitle: "Tu voucher", voucherText: "Ábrelo en el celular o guárdalo en PDF. Con tu número de reserva basta; no hace falta imprimirlo.", voucherBtn: "Ver o descargar mi voucher",
    beforeTitle: "Antes de ir", early: "Llega 10 minutos antes al punto de encuentro.", keepRef: "Ten a la mano tu número de reserva: está en este enlace y en tu voucher.",
    tip: "Es un free tour: al final, deja a tu guía la propina que consideres justa, en efectivo y en moneda local. Lleva billetes chicos o cambio.",
    guideTitle: "¿No encuentras a tu guía?", guideStep1: "Revisa la hora y el punto de encuentro; el mapa te lleva al lugar exacto.",
    guideStep2: "Si no lo ves, escríbele a Mila por WhatsApp: el mensaje ya lleva tu número de reserva y ella contacta al organizador por ti.", guideBtn: "Escríbele a Mila por WhatsApp",
  },
  en: {
    voucherTitle: "Your voucher", voucherText: "Open it on your phone or save it as a PDF. Your booking number is enough; no need to print it.", voucherBtn: "View or download my voucher",
    beforeTitle: "Before you go", early: "Arrive 10 minutes early at the meeting point.", keepRef: "Keep your booking number handy: it's on this page and on your voucher.",
    tip: "It's a free tour: at the end, give your guide what you think is fair, in cash and in local currency. Bring small bills or change.",
    guideTitle: "Can't find your guide?", guideStep1: "Check the time and meeting point; the map takes you to the exact spot.",
    guideStep2: "If you still can't see them, message Mila on WhatsApp: the message already includes your booking number and she contacts the organizer for you.", guideBtn: "Message Mila on WhatsApp",
  },
  pt: {
    voucherTitle: "Seu voucher", voucherText: "Abra no celular ou salve em PDF. Basta o número da reserva; não precisa imprimir.", voucherBtn: "Ver ou baixar meu voucher",
    beforeTitle: "Antes de ir", early: "Chegue 10 minutos antes ao ponto de encontro.", keepRef: "Tenha à mão o número da reserva: está nesta página e no seu voucher.",
    tip: "É um free tour: no final, dê ao seu guia a gorjeta que achar justa, em dinheiro e na moeda local. Leve notas pequenas ou trocado.",
    guideTitle: "Não encontra seu guia?", guideStep1: "Confira o horário e o ponto de encontro; o mapa leva você ao local exato.",
    guideStep2: "Se não o vir, escreva para a Mila no WhatsApp: a mensagem já leva o número da reserva e ela fala com o organizador por você.", guideBtn: "Escreva para a Mila no WhatsApp",
  },
  fr: {
    voucherTitle: "Votre voucher", voucherText: "Ouvrez-le sur votre téléphone ou enregistrez-le en PDF. Votre numéro de réservation suffit ; inutile de l'imprimer.", voucherBtn: "Voir ou télécharger mon voucher",
    beforeTitle: "Avant de partir", early: "Arrivez 10 minutes en avance au point de rendez-vous.", keepRef: "Gardez votre numéro de réservation à portée de main : il figure sur cette page et sur votre voucher.",
    tip: "C'est un free tour : à la fin, donnez à votre guide le pourboire que vous jugez juste, en espèces et en monnaie locale. Prévoyez des petites coupures ou de la monnaie.",
    guideTitle: "Vous ne trouvez pas votre guide ?", guideStep1: "Vérifiez l'heure et le point de rendez-vous ; la carte vous mène au lieu exact.",
    guideStep2: "Si vous ne le voyez pas, écrivez à Mila sur WhatsApp : le message contient déjà votre numéro de réservation et elle contacte l'organisateur pour vous.", guideBtn: "Écrire à Mila sur WhatsApp",
  },
  it: {
    voucherTitle: "Il tuo voucher", voucherText: "Aprilo sul telefono o salvalo in PDF. Basta il numero di prenotazione; non serve stamparlo.", voucherBtn: "Vedi o scarica il mio voucher",
    beforeTitle: "Prima di andare", early: "Arriva 10 minuti prima al punto d'incontro.", keepRef: "Tieni a portata di mano il numero di prenotazione: è in questa pagina e nel tuo voucher.",
    tip: "È un free tour: alla fine, lascia alla tua guida la mancia che ritieni giusta, in contanti e nella valuta locale. Porta banconote piccole o spiccioli.",
    guideTitle: "Non trovi la tua guida?", guideStep1: "Controlla l'orario e il punto d'incontro; la mappa ti porta nel punto esatto.",
    guideStep2: "Se non la vedi, scrivi a Mila su WhatsApp: il messaggio contiene già il numero di prenotazione e lei contatta l'organizzatore per te.", guideBtn: "Scrivi a Mila su WhatsApp",
  },
  de: {
    voucherTitle: "Ihr Voucher", voucherText: "Öffnen Sie ihn auf dem Handy oder speichern Sie ihn als PDF. Ihre Buchungsnummer reicht; Ausdrucken ist nicht nötig.", voucherBtn: "Voucher ansehen oder herunterladen",
    beforeTitle: "Bevor Sie losgehen", early: "Seien Sie 10 Minuten vorher am Treffpunkt.", keepRef: "Halten Sie Ihre Buchungsnummer bereit: Sie steht auf dieser Seite und auf Ihrem Voucher.",
    tip: "Es ist eine Free Tour: Geben Sie Ihrem Guide am Ende ein Trinkgeld, das Sie für fair halten, in bar und in Landeswährung. Nehmen Sie kleine Scheine oder Kleingeld mit.",
    guideTitle: "Sie finden Ihren Guide nicht?", guideStep1: "Prüfen Sie Uhrzeit und Treffpunkt; die Karte bringt Sie zum genauen Ort.",
    guideStep2: "Wenn Sie ihn nicht sehen, schreiben Sie Mila auf WhatsApp: Die Nachricht enthält schon Ihre Buchungsnummer, und sie kontaktiert den Veranstalter für Sie.", guideBtn: "Mila auf WhatsApp schreiben",
  },
};

// REQ-10642
export function extrasCopy(lang: ReservaLang): Extras {
  return EXTRAS[lang];
}

/** «Antes de ir»: llegar antes, el número a la mano y, solo en free tours (REQ-812: con precio no hay propina), la propina. */
// REQ-10642
export function antesDeIr(lang: ReservaLang, free: boolean): string[] {
  const t = EXTRAS[lang];
  return [t.early, t.keepRef, ...(free ? [t.tip] : [])];
}

/** Mensaje prellenado para Mila cuando el cliente no encuentra a su guía (con su número de reserva). */
// REQ-10642
export function mensajeGuiaPerdido(lang: ReservaLang, refNumber: string, tour: string | null): string {
  const en = lang !== "es";
  return mensajeMila({ lang: en ? "en" : "es", folio: refNumber, viaje: tour, quiero: en ? "I can't find my guide" : "no encuentro a mi guía" });
}

/** Enlace del voucher de la reserva (mismo token privado del enlace). */
// REQ-10642
export const voucherHref = (token: string) => `/reserva/${encodeURIComponent(token)}/voucher`;

/**
 * Idioma de «Mi reserva»: la cookie o la URL del sitio si existen; si no (primera visita desde el correo), el idioma
 * del navegador (Accept-Language), que es el mismo que el menú y el pie detectan en el cliente (Gate 1 B). Así el cuerpo
 * y el menú no salen en idiomas distintos (REQ-1628). Sin idioma soportado, español.
 */
// REQ-10604
export function reservaLangFrom(o: { routeLang: string; fromCookieOrUrl: boolean; acceptLanguage: string | null | undefined }): ReservaLang {
  if (o.fromCookieOrUrl) return reservaLang(o.routeLang);
  for (const part of (o.acceptLanguage ?? "").split(",")) {
    const code = part.split(";")[0].trim().slice(0, 2).toLowerCase();
    if ((RESERVA_LANGS as readonly string[]).includes(code)) return code as ReservaLang;
  }
  return "es";
}
