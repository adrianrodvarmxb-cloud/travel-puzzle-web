/**
 * Correos de cambio de estado de una reserva:
 * - rejected: el organizador rechazó la reserva (obligatorio en Modo 2 de Freetour).
 * - canceled: el cliente canceló desde su enlace.
 * - modified: el cliente cambió fecha, hora, idioma o personas (solo free tours).
 * - expired: la sesión de pago de un tour de pago venció sin pago y la reserva se canceló (REQ-932).
 * Funciones puras, con el mismo marco visual que la confirmación.
 */
import { BRAND as B } from "./brand";
import { esc, kit, renderShell, supportCard, whatsappUrl, UI, MONO, type ContactInfo, BOTON_MILA, mensajeMila } from "./email-layout"; // REQ-11178
import { describeBooking, calendarLinks, type EmailLang } from "./booking-email";
import { crossSellText, renderCrossSellHtml, type CrossSellBlock } from "./cross-sell";

export type StatusKind = "rejected" | "canceled" | "modified" | "expired";

export interface StatusEmailData {
  kind: StatusKind;
  lang: EmailLang;
  refNumber: string;
  firstName: string;
  tourTitle: string;
  eventDate: string | null;
  eventUtcDate?: string | null;
  duration?: string | null;
  tourLanguage: string | null;
  adults: number;
  children: number;
  meetingPoint?: string | null;
  /** Motivo del rechazo, si el organizador lo indicó. */
  reason?: string | null;
  /** Enlace privado de la reserva (solo en "modified"; en las demás ya no aplica). */
  manageUrl?: string | null;
  /** Página del tour, para reservar otra fecha. */
  tourUrl?: string | null;
  /** Otros tours en la misma ciudad (alternativas). */
  cityName?: string | null;
  moreTours?: { title: string; url: string; imageUrl: string; rating?: number | null; isFree?: boolean }[];
  logoUrl: string;
  animatedLogoUrl?: string;
  iconsBaseUrl?: string;
  contact?: ContactInfo;
  /** REQ-262 / REQ-264: venta cruzada; solo se pinta en «modified», nunca en rechazo ni cancelación. */
  crossSell?: CrossSellBlock | null;
  /** REQ-811: la reserva tenía precio (tour de pago o free tour con tarifa fija). */
  paid?: boolean;
  /** REQ-811: en una cancelación pagada, si toca reembolso (≥ 24 h antes) o no; null = no se sabe, no se afirma. */
  refund?: "full" | "none" | null;
  /** REQ-11361: la cancelación la hizo el organizador (FREETOUR la marcó cancelada), no el cliente. */
  byOrganizer?: boolean;
}

// REQ-11361: cancelación hecha por el organizador (aviso obligatorio en Modo 2, cumplimiento-freetour A3; D3: reembolso automático).
const ORGANIZER_CANCEL = {
  es: {
    subject: (t: string) => `El organizador canceló tu tour – ${t}`,
    hero: "El organizador canceló tu tour",
    intro: (n: string) => `Hola ${n}: el organizador canceló este tour y tu reserva quedó cancelada. No tienes que hacer nada más.`,
    paid: "Como el tour era de pago, el reembolso de lo que pagaste es automático; puede tardar unos días en verse según tu banco.",
  },
  en: {
    subject: (t: string) => `The organizer canceled your tour – ${t}`,
    hero: "The organizer canceled your tour",
    intro: (n: string) => `Hi ${n}, the organizer canceled this tour and your booking is canceled. There's nothing else you need to do.`,
    paid: "Since it was a paid tour, the refund of what you paid is automatic; it may take a few days to show up, depending on your bank.",
  },  // REQ-11540
  pt: {
    subject: (t: string) => `O organizador cancelou seu tour – ${t}`,
    hero: "O organizador cancelou seu tour",
    intro: (n: string) => `Olá, ${n}! O organizador cancelou este tour e sua reserva foi cancelada. Você não precisa fazer mais nada.`,
    paid: "Como o tour era pago, o reembolso do que você pagou é automático; pode levar alguns dias para aparecer, dependendo do seu banco.",
  },
  fr: {
    subject: (t: string) => `L'organisateur a annulé votre visite – ${t}`,
    hero: "L'organisateur a annulé votre visite",
    intro: (n: string) => `Bonjour ${n}, l'organisateur a annulé cette visite et votre réservation est annulée. Vous n'avez rien d'autre à faire.`,
    paid: "Comme la visite était payante, le remboursement de ce que vous avez payé est automatique ; il peut prendre quelques jours selon votre banque.",
  },
  de: {
    subject: (t: string) => `Der Veranstalter hat deine Tour abgesagt – ${t}`,
    hero: "Der Veranstalter hat deine Tour abgesagt",
    intro: (n: string) => `Hallo ${n}, der Veranstalter hat diese Tour abgesagt und deine Buchung ist storniert. Du musst nichts weiter tun.`,
    paid: "Da die Tour kostenpflichtig war, wird dir der gezahlte Betrag automatisch erstattet; je nach Bank kann es ein paar Tage dauern.",
  },
  it: {
    subject: (t: string) => `L'organizzatore ha annullato il tuo tour – ${t}`,
    hero: "L'organizzatore ha annullato il tuo tour",
    intro: (n: string) => `Ciao ${n}, l'organizzatore ha annullato questo tour e la tua prenotazione è stata annullata. Non devi fare nient'altro.`,
    paid: "Poiché il tour era a pagamento, il rimborso di quanto pagato è automatico; può richiedere qualche giorno, a seconda della tua banca.",
  },
};

// REQ-811 (D3): qué pasa con lo pagado. Rechazo = reembolso automático (términos §12; soporte, 4 nov 2026).
const PAID_COPY = {
  es: {
    rejected: (n: string) => `Hola ${n}: el organizador del tour no pudo aceptar tu reserva. Como el tour era de pago, el reembolso de lo que pagaste es automático; puede tardar unos días en verse según tu banco.`,
    full: "Cancelaste con 24 h o más de anticipación: el reembolso de lo que pagaste es automático.",
    none: "Cancelaste con menos de 24 h de anticipación: según la política del tour, no hay reembolso.",
  },
  en: {
    rejected: (n: string) => `Hi ${n}, the tour organizer couldn't accept your booking. Since it was a paid tour, the refund of what you paid is automatic; it may take a few days to show up, depending on your bank.`,
    full: "You canceled 24 h or more in advance: the refund of what you paid is automatic.",
    none: "You canceled less than 24 h in advance: under the tour's policy, there is no refund.",
  },  // REQ-11540
  pt: {
    rejected: (n: string) => `Olá, ${n}! O organizador do tour não pôde aceitar sua reserva. Como o tour era pago, o reembolso do que você pagou é automático; pode levar alguns dias para aparecer, dependendo do seu banco.`,
    full: "Você cancelou com 24 h ou mais de antecedência: o reembolso do que você pagou é automático.",
    none: "Você cancelou com menos de 24 h de antecedência: pela política do tour, não há reembolso.",
  },
  fr: {
    rejected: (n: string) => `Bonjour ${n}, l'organisateur de la visite n'a pas pu accepter votre réservation. Comme la visite était payante, le remboursement de ce que vous avez payé est automatique ; il peut prendre quelques jours selon votre banque.`,
    full: "Vous avez annulé 24 h ou plus à l'avance : le remboursement de ce que vous avez payé est automatique.",
    none: "Vous avez annulé moins de 24 h à l'avance : selon la politique de la visite, il n'y a pas de remboursement.",
  },
  de: {
    rejected: (n: string) => `Hallo ${n}, der Veranstalter der Tour konnte deine Buchung nicht annehmen. Da die Tour kostenpflichtig war, wird dir der gezahlte Betrag automatisch erstattet; je nach Bank kann es ein paar Tage dauern.`,
    full: "Du hast 24 Std. oder mehr vorher storniert: Der gezahlte Betrag wird automatisch erstattet.",
    none: "Du hast weniger als 24 Std. vorher storniert: Laut den Bedingungen der Tour gibt es keine Erstattung.",
  },
  it: {
    rejected: (n: string) => `Ciao ${n}, l'organizzatore del tour non ha potuto accettare la tua prenotazione. Poiché il tour era a pagamento, il rimborso di quanto pagato è automatico; può richiedere qualche giorno, a seconda della tua banca.`,
    full: "Hai annullato con 24 h o più di anticipo: il rimborso di quanto pagato è automatico.",
    none: "Hai annullato con meno di 24 h di anticipo: secondo la politica del tour, non è previsto alcun rimborso.",
  },
};

const T = {
  es: {
    rejected: {
      subject: (t: string) => `Tu reserva no pudo confirmarse – ${t}`,
      status: "Reserva rechazada",
      hero: "Tu reserva no pudo confirmarse",
      intro: (n: string) => `Hola ${n}: el organizador del tour no pudo aceptar tu reserva. No se te cobró nada y no tienes que hacer nada más.`,
      reason: "Motivo indicado por el organizador",
      cta: "Buscar otra fecha de este tour",
      moreTitle: (c: string | null) => (c ? `Otros planes en ${c}` : "Otros planes para tu viaje"),
    },
    canceled: {
      subject: (t: string) => `Tu reserva quedó cancelada – ${t}`,
      status: "Reserva cancelada",
      hero: "Listo, cancelamos tu reserva",
      intro: (n: string) => `Hola ${n}: tu lugar quedó liberado para otro viajero. Gracias por avisar a tiempo.`,
      reason: "",
      cta: "Quiero otra fecha",
      moreTitle: (c: string | null) => (c ? `¿Otro plan en ${c}?` : "¿Otro plan para tu viaje?"),
    },
    modified: {
      subject: (t: string) => `Tu reserva se actualizó – ${t}`,
      status: "Reserva modificada",
      hero: "Tu reserva se actualizó",
      intro: (n: string) => `Hola ${n}: guardamos tus cambios. Estos son los datos nuevos de tu reserva:`,
      reason: "",
      cta: "Ver, cambiar o cancelar mi reserva",
      moreTitle: (c: string | null) => (c ? `Más planes en ${c}` : "Más planes para tu viaje"),
    },
    // REQ-932
    expired: {
      subject: (t: string) => `Tu reserva se canceló: no se completó el pago – ${t}`,
      status: "Reserva cancelada",
      hero: "Tu reserva se canceló",
      intro: (n: string) => `Hola ${n}: el enlace de pago venció y no recibimos el pago, así que cancelamos la reserva y liberamos el lugar. No se te cobró nada. Si todavía quieres ir, puedes reservar de nuevo.`,
      reason: "",
      cta: "Lo quiero de nuevo",
      moreTitle: (c: string | null) => (c ? `Otros planes en ${c}` : "Otros planes para tu viaje"),
    },
    ref: "Número de reserva", when: "Cuándo", who: "Quiénes", lang: "Idioma", tour: "Tour",
    calendar: "Actualiza tu calendario",
    help: "¿Dudas? Estamos para ayudarte",
    whatsapp: BOTON_MILA.es /* REQ-11178; LEGACY: «Escríbenos por WhatsApp» */,
    waSub: "Toca el botón y escríbele a Mila por WhatsApp; ya lleva tu número de reserva.",
    waText: (ref: string, viaje?: string | null) => mensajeMila({ lang: "es", folio: ref, viaje, quiero: "tengo una duda" }), // REQ-11178
    explore: "Explora", support: "Soporte",
    free: "Free tour", see: "Ver tour",
    myBooking: "Mi reserva", helpShort: "Ayuda", follow: "Síguenos", slogan: "Te armamos tu viaje",
    footer: "Travel Puzzle México · travelpuzzle.com.mx",
  },
  en: {
    rejected: {
      subject: (t: string) => `Your booking couldn't be confirmed – ${t}`,
      status: "Booking declined",
      hero: "Your booking couldn't be confirmed",
      intro: (n: string) => `Hi ${n}, the tour organizer couldn't accept your booking. You haven't been charged and there's nothing else you need to do.`,
      reason: "Reason given by the organizer",
      cta: "Find another date for this tour",
      moreTitle: (c: string | null) => (c ? `Other things to do in ${c}` : "Other ideas for your trip"),
    },
    canceled: {
      subject: (t: string) => `Your booking has been canceled – ${t}`,
      status: "Booking canceled",
      hero: "Done, your booking is canceled",
      intro: (n: string) => `Hi ${n}, your spot is now free for another traveler. Thanks for letting us know in time.`,
      reason: "",
      cta: "I want another date",
      moreTitle: (c: string | null) => (c ? `Another plan in ${c}?` : "Another plan for your trip?"),
    },
    modified: {
      subject: (t: string) => `Your booking has been updated – ${t}`,
      status: "Booking updated",
      hero: "Your booking has been updated",
      intro: (n: string) => `Hi ${n}, we saved your changes. Here are your new booking details:`,
      reason: "",
      cta: "View, change or cancel my booking",
      moreTitle: (c: string | null) => (c ? `More things to do in ${c}` : "More ideas for your trip"),
    },
    // REQ-932
    expired: {
      subject: (t: string) => `Your booking was canceled: the payment wasn't completed – ${t}`,
      status: "Booking canceled",
      hero: "Your booking was canceled",
      intro: (n: string) => `Hi ${n}, the payment link expired and we didn't receive the payment, so we canceled the booking and released the spot. You haven't been charged. If you still want to go, you can book again.`,
      reason: "",
      cta: "I want it again",
      moreTitle: (c: string | null) => (c ? `Other things to do in ${c}` : "Other ideas for your trip"),
    },
    ref: "Booking number", when: "When", who: "Who", lang: "Language", tour: "Tour",
    calendar: "Update your calendar",
    help: "Questions? We're here to help",
    whatsapp: BOTON_MILA.en /* REQ-11178 */,
    waSub: "Tap the button to message Mila on WhatsApp; your booking number is already in it.",
    waText: (ref: string, viaje?: string | null) => mensajeMila({ lang: "en", folio: ref, viaje, quiero: "I have a question" }), // REQ-11178
    explore: "Explore", support: "Support",
    free: "Free tour", see: "See tour",
    myBooking: "My booking", helpShort: "Help", follow: "Follow us", slogan: "Te armamos tu viaje",
    footer: "Travel Puzzle México · travelpuzzle.com.mx",
  },
  // REQ-11540: pt, fr, de e it (idioma de la compra).
  pt: {
    rejected: {
      subject: (t: string) => `Sua reserva não pôde ser confirmada – ${t}`,
      status: "Reserva recusada",
      hero: "Sua reserva não pôde ser confirmada",
      intro: (n: string) => `Olá, ${n}! O organizador do tour não pôde aceitar sua reserva. Nada foi cobrado e você não precisa fazer mais nada.`,
      reason: "Motivo informado pelo organizador",
      cta: "Buscar outra data deste tour",
      moreTitle: (c: string | null) => (c ? `Outros passeios em ${c}` : "Outras ideias para sua viagem"),
    },
    canceled: {
      subject: (t: string) => `Sua reserva foi cancelada – ${t}`,
      status: "Reserva cancelada",
      hero: "Pronto, cancelamos sua reserva",
      intro: (n: string) => `Olá, ${n}! Seu lugar ficou livre para outro viajante. Obrigado por avisar a tempo.`,
      reason: "",
      cta: "Quero outra data",
      moreTitle: (c: string | null) => (c ? `Outro passeio em ${c}?` : "Outro passeio para sua viagem?"),
    },
    modified: {
      subject: (t: string) => `Sua reserva foi atualizada – ${t}`,
      status: "Reserva alterada",
      hero: "Sua reserva foi atualizada",
      intro: (n: string) => `Olá, ${n}! Salvamos suas alterações. Estes são os novos dados da sua reserva:`,
      reason: "",
      cta: "Ver, alterar ou cancelar minha reserva",
      moreTitle: (c: string | null) => (c ? `Mais passeios em ${c}` : "Mais ideias para sua viagem"),
    },
    expired: {
      subject: (t: string) => `Sua reserva foi cancelada: o pagamento não foi concluído – ${t}`,
      status: "Reserva cancelada",
      hero: "Sua reserva foi cancelada",
      intro: (n: string) => `Olá, ${n}! O link de pagamento expirou e não recebemos o pagamento, então cancelamos a reserva e liberamos o lugar. Nada foi cobrado. Se ainda quiser ir, pode reservar de novo.`,
      reason: "",
      cta: "Eu quero de novo",
      moreTitle: (c: string | null) => (c ? `Outros passeios em ${c}` : "Outras ideias para sua viagem"),
    },
    ref: "Número da reserva", when: "Quando", who: "Quem", lang: "Idioma", tour: "Tour",
    calendar: "Atualize sua agenda",
    help: "Dúvidas? Estamos aqui para ajudar",
    whatsapp: BOTON_MILA.pt,
    waSub: "Toque no botão e escreva para a Mila pelo WhatsApp; ela já leva seu número de reserva.",
    waText: (ref: string, viaje?: string | null) => mensajeMila({ lang: "pt", folio: ref, viaje, quiero: "tenho uma dúvida" }),
    explore: "Explore", support: "Suporte",
    free: "Free tour", see: "Ver tour",
    myBooking: "Minha reserva", helpShort: "Ajuda", follow: "Siga-nos", slogan: "Te armamos tu viaje",
    footer: "Travel Puzzle México · travelpuzzle.com.mx",
  },
  fr: {
    rejected: {
      subject: (t: string) => `Votre réservation n'a pas pu être confirmée – ${t}`,
      status: "Réservation refusée",
      hero: "Votre réservation n'a pas pu être confirmée",
      intro: (n: string) => `Bonjour ${n}, l'organisateur de la visite n'a pas pu accepter votre réservation. Vous n'avez pas été débité et vous n'avez rien d'autre à faire.`,
      reason: "Motif indiqué par l'organisateur",
      cta: "Chercher une autre date pour cette visite",
      moreTitle: (c: string | null) => (c ? `Autres activités à ${c}` : "Autres idées pour votre voyage"),
    },
    canceled: {
      subject: (t: string) => `Votre réservation a été annulée – ${t}`,
      status: "Réservation annulée",
      hero: "C'est fait, votre réservation est annulée",
      intro: (n: string) => `Bonjour ${n}, votre place est désormais libre pour un autre voyageur. Merci de nous avoir prévenus à temps.`,
      reason: "",
      cta: "Je veux une autre date",
      moreTitle: (c: string | null) => (c ? `Une autre activité à ${c} ?` : "Une autre activité pour votre voyage ?"),
    },
    modified: {
      subject: (t: string) => `Votre réservation a été mise à jour – ${t}`,
      status: "Réservation modifiée",
      hero: "Votre réservation a été mise à jour",
      intro: (n: string) => `Bonjour ${n}, nous avons enregistré vos modifications. Voici les nouvelles informations de votre réservation :`,
      reason: "",
      cta: "Voir, modifier ou annuler ma réservation",
      moreTitle: (c: string | null) => (c ? `Plus d'activités à ${c}` : "Plus d'idées pour votre voyage"),
    },
    expired: {
      subject: (t: string) => `Votre réservation a été annulée : le paiement n'a pas été effectué – ${t}`,
      status: "Réservation annulée",
      hero: "Votre réservation a été annulée",
      intro: (n: string) => `Bonjour ${n}, le lien de paiement a expiré et nous n'avons pas reçu le paiement ; nous avons donc annulé la réservation et libéré la place. Vous n'avez pas été débité. Si vous souhaitez toujours y aller, vous pouvez réserver à nouveau.`,
      reason: "",
      cta: "Je le veux à nouveau",
      moreTitle: (c: string | null) => (c ? `Autres activités à ${c}` : "Autres idées pour votre voyage"),
    },
    ref: "Numéro de réservation", when: "Quand", who: "Qui", lang: "Langue", tour: "Tour",
    calendar: "Mettez à jour votre agenda",
    help: "Des questions ? Nous sommes là pour vous aider",
    whatsapp: BOTON_MILA.fr,
    waSub: "Touchez le bouton pour écrire à Mila sur WhatsApp ; votre numéro de réservation y est déjà.",
    waText: (ref: string, viaje?: string | null) => mensajeMila({ lang: "fr", folio: ref, viaje, quiero: "j'ai une question" }),
    explore: "Explorer", support: "Assistance",
    free: "Free tour", see: "Voir la visite",
    myBooking: "Ma réservation", helpShort: "Aide", follow: "Suivez-nous", slogan: "Te armamos tu viaje",
    footer: "Travel Puzzle México · travelpuzzle.com.mx",
  },
  de: {
    rejected: {
      subject: (t: string) => `Deine Buchung konnte nicht bestätigt werden – ${t}`,
      status: "Buchung abgelehnt",
      hero: "Deine Buchung konnte nicht bestätigt werden",
      intro: (n: string) => `Hallo ${n}, der Veranstalter der Tour konnte deine Buchung nicht annehmen. Dir wurde nichts berechnet und du musst nichts weiter tun.`,
      reason: "Vom Veranstalter genannter Grund",
      cta: "Anderes Datum für diese Tour suchen",
      moreTitle: (c: string | null) => (c ? `Weitere Erlebnisse in ${c}` : "Weitere Ideen für deine Reise"),
    },
    canceled: {
      subject: (t: string) => `Deine Buchung wurde storniert – ${t}`,
      status: "Buchung storniert",
      hero: "Erledigt, deine Buchung ist storniert",
      intro: (n: string) => `Hallo ${n}, dein Platz ist jetzt für andere Reisende frei. Danke, dass du rechtzeitig Bescheid gegeben hast.`,
      reason: "",
      cta: "Ich will ein anderes Datum",
      moreTitle: (c: string | null) => (c ? `Ein anderes Erlebnis in ${c}?` : "Ein anderes Erlebnis für deine Reise?"),
    },
    modified: {
      subject: (t: string) => `Deine Buchung wurde aktualisiert – ${t}`,
      status: "Buchung geändert",
      hero: "Deine Buchung wurde aktualisiert",
      intro: (n: string) => `Hallo ${n}, wir haben deine Änderungen gespeichert. Das sind die neuen Daten deiner Buchung:`,
      reason: "",
      cta: "Buchung ansehen, ändern oder stornieren",
      moreTitle: (c: string | null) => (c ? `Mehr Erlebnisse in ${c}` : "Mehr Ideen für deine Reise"),
    },
    expired: {
      subject: (t: string) => `Deine Buchung wurde storniert: Die Zahlung wurde nicht abgeschlossen – ${t}`,
      status: "Buchung storniert",
      hero: "Deine Buchung wurde storniert",
      intro: (n: string) => `Hallo ${n}, der Zahlungslink ist abgelaufen und wir haben keine Zahlung erhalten. Deshalb haben wir die Buchung storniert und den Platz freigegeben. Dir wurde nichts berechnet. Wenn du trotzdem teilnehmen möchtest, kannst du erneut buchen.`,
      reason: "",
      cta: "Ich möchte es noch einmal",
      moreTitle: (c: string | null) => (c ? `Weitere Erlebnisse in ${c}` : "Weitere Ideen für deine Reise"),
    },
    ref: "Buchungsnummer", when: "Wann", who: "Wer", lang: "Sprache", tour: "Tour",
    calendar: "Aktualisiere deinen Kalender",
    help: "Fragen? Wir helfen dir gern",
    whatsapp: BOTON_MILA.de,
    waSub: "Tippe auf den Button und schreib Mila auf WhatsApp; deine Buchungsnummer ist schon drin.",
    waText: (ref: string, viaje?: string | null) => mensajeMila({ lang: "de", folio: ref, viaje, quiero: "ich habe eine Frage" }),
    explore: "Entdecken", support: "Support",
    free: "Free tour", see: "Tour ansehen",
    myBooking: "Meine Buchung", helpShort: "Hilfe", follow: "Folge uns", slogan: "Te armamos tu viaje",
    footer: "Travel Puzzle México · travelpuzzle.com.mx",
  },
  it: {
    rejected: {
      subject: (t: string) => `La tua prenotazione non è stata confermata – ${t}`,
      status: "Prenotazione rifiutata",
      hero: "La tua prenotazione non è stata confermata",
      intro: (n: string) => `Ciao ${n}, l'organizzatore del tour non ha potuto accettare la tua prenotazione. Non ti è stato addebitato nulla e non devi fare nient'altro.`,
      reason: "Motivo indicato dall'organizzatore",
      cta: "Cerca un'altra data per questo tour",
      moreTitle: (c: string | null) => (c ? `Altre attività a ${c}` : "Altre idee per il tuo viaggio"),
    },
    canceled: {
      subject: (t: string) => `La tua prenotazione è stata annullata – ${t}`,
      status: "Prenotazione annullata",
      hero: "Fatto, abbiamo annullato la tua prenotazione",
      intro: (n: string) => `Ciao ${n}, il tuo posto ora è libero per un altro viaggiatore. Grazie per averci avvisato in tempo.`,
      reason: "",
      cta: "Voglio un'altra data",
      moreTitle: (c: string | null) => (c ? `Un altro programma a ${c}?` : "Un altro programma per il tuo viaggio?"),
    },
    modified: {
      subject: (t: string) => `La tua prenotazione è stata aggiornata – ${t}`,
      status: "Prenotazione modificata",
      hero: "La tua prenotazione è stata aggiornata",
      intro: (n: string) => `Ciao ${n}, abbiamo salvato le tue modifiche. Ecco i nuovi dati della prenotazione:`,
      reason: "",
      cta: "Vedi, modifica o annulla la mia prenotazione",
      moreTitle: (c: string | null) => (c ? `Altre attività a ${c}` : "Altre idee per il tuo viaggio"),
    },
    expired: {
      subject: (t: string) => `La tua prenotazione è stata annullata: il pagamento non è stato completato – ${t}`,
      status: "Prenotazione annullata",
      hero: "La tua prenotazione è stata annullata",
      intro: (n: string) => `Ciao ${n}, il link di pagamento è scaduto e non abbiamo ricevuto il pagamento, quindi abbiamo annullato la prenotazione e liberato il posto. Non ti è stato addebitato nulla. Se vuoi ancora partecipare, puoi prenotare di nuovo.`,
      reason: "",
      cta: "Lo voglio di nuovo",
      moreTitle: (c: string | null) => (c ? `Altre attività a ${c}` : "Altre idee per il tuo viaggio"),
    },
    ref: "Numero di prenotazione", when: "Quando", who: "Chi", lang: "Lingua", tour: "Tour",
    calendar: "Aggiorna il tuo calendario",
    help: "Domande? Siamo qui per aiutarti",
    whatsapp: BOTON_MILA.it,
    waSub: "Tocca il pulsante e scrivi a Mila su WhatsApp; il tuo numero di prenotazione è già incluso.",
    waText: (ref: string, viaje?: string | null) => mensajeMila({ lang: "it", folio: ref, viaje, quiero: "ho un dubbio" }),
    explore: "Esplora", support: "Assistenza",
    free: "Free tour", see: "Vedi tour",
    myBooking: "La mia prenotazione", helpShort: "Aiuto", follow: "Seguici", slogan: "Te armamos tu viaje",
    footer: "Travel Puzzle México · travelpuzzle.com.mx",
  },
};

const STATUS_COLOR: Record<StatusKind, { dot: string; text: string }> = {
  rejected: { dot: "#FF6B5A", text: "#FFB3A8" },
  canceled: { dot: B.yellow, text: "#F3F8B0" },
  modified: { dot: B.lightBlue, text: "#9FD3FF" },
  expired: { dot: B.yellow, text: "#F3F8B0" },
};

// REQ-079: correos de cancelación y rechazo de Modo 2.
export function buildStatusEmail(d: StatusEmailData) {
  const t = T[d.lang];
  const org = d.kind === "canceled" && d.byOrganizer ? ORGANIZER_CANCEL[d.lang] : null; // REQ-11361
  const k = org ? { ...t[d.kind], subject: org.subject, hero: org.hero, intro: org.intro } : t[d.kind];
  const { N9, N8, LINE, DIM } = UI;
  const { eyebrow, h2, ghost, primary, passCell, status } = kit();
  const { when, people, tourLang } = describeBooking(d.lang, d);
  const waUrl = whatsappUrl(d.contact?.whatsapp, t.waText(d.refNumber, d.tourTitle));
  const isActive = d.kind === "modified";
  const ctaUrl = isActive ? d.manageUrl : d.tourUrl;
  const cal = isActive && d.manageUrl
    ? calendarLinks({ title: d.tourTitle, eventDate: d.eventDate, eventUtcDate: d.eventUtcDate, duration: d.duration ?? null, location: d.meetingPoint ?? null, details: `${t.ref}: ${d.refNumber}\n${d.manageUrl}` })
    : null;
  const more = (d.moreTours ?? []).filter((x) => /^https:\/\//.test(x.imageUrl) && /^https?:\/\//.test(x.url)).slice(0, 3);
  const reason = d.kind === "rejected" && d.reason?.trim() ? d.reason.trim().slice(0, 400) : null;
  const subject = k.subject(d.tourTitle);
  // REQ-811
  const pc = PAID_COPY[d.lang];
  const intro = d.paid && d.kind === "rejected" ? pc.rejected(d.firstName) : k.intro(d.firstName);
  const refundLine = org ? (d.paid ? org.paid : null) : d.paid && d.kind === "canceled" && d.refund ? pc[d.refund] : null; // REQ-11361
  const color = STATUS_COLOR[d.kind];
  const dim = !isActive ? "opacity:0.75;" : "";
  const cross = d.kind === "modified" ? d.crossSell ?? null : null; // REQ-262

  const body = `<tr><td style="background:${N9};background-image:linear-gradient(160deg,${N9} 0%,${N8} 55%,${B.darkBlue} 100%);padding:26px 26px 30px">
${status(k.status, color.dot, color.text)}
<h1 style="margin:14px 0 8px;font-size:30px;line-height:1.15;color:#ffffff;font-weight:700;letter-spacing:-0.6px">${esc(k.hero)}</h1>
<p style="margin:0;font-size:15px;line-height:1.55;color:#C9D6F5">${esc(intro)}</p>${refundLine ? `<p style="margin:10px 0 0;font-size:15px;line-height:1.55;color:#C9D6F5">${esc(refundLine)}</p>` : ""}
</td></tr>

<tr><td style="padding:24px 22px 6px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${N9};background-image:linear-gradient(135deg,${N9},${N8});border-radius:16px;border:1px solid #22336B;${dim}">
<tr><td colspan="3" style="padding:16px 16px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td style="font-family:${MONO};font-size:10px;letter-spacing:2px;text-transform:uppercase;color:${DIM}">${esc(t.ref)}</td>
<td align="right" style="font-family:${MONO};font-size:10px;letter-spacing:2px;text-transform:uppercase;color:${color.text}">● ${esc(k.status)}</td>
</tr></table>
<div style="font-family:${MONO};font-size:22px;font-weight:700;color:#ffffff;letter-spacing:1.5px;margin-top:6px;word-break:break-all${isActive ? "" : ";text-decoration:line-through;text-decoration-color:#5F73AD"}">${esc(d.refNumber)}</div>
<div style="font-size:14px;font-weight:600;color:#C9D6F5;margin-top:6px">${esc(d.tourTitle)}</div>
</td></tr>
<tr><td colspan="3" style="padding:0 16px"><div style="border-top:1px dashed #34467F;height:0;line-height:0;font-size:0">&nbsp;</div></td></tr>
<tr>${passCell(t.when, when ?? "—")}${passCell(t.who, people)}${passCell(t.lang, tourLang ?? "—")}</tr>
</table>
</td></tr>

${reason ? `<tr><td style="padding:12px 22px 0"><div style="border:1px solid ${LINE};border-left:4px solid #FF6B5A;border-radius:12px;padding:14px 16px">
<div style="font-family:${MONO};font-size:10px;letter-spacing:2px;text-transform:uppercase;color:${B.muted}">${esc(k.reason)}</div>
<div style="font-size:14px;line-height:1.5;color:${N9};margin-top:4px">${esc(reason)}</div></div></td></tr>` : ""}

${ctaUrl ? `<tr><td align="center" style="padding:24px 26px 0">
${primary(ctaUrl, k.cta)}
${cal ? `<div style="margin-top:10px">${ghost(cal.google, "Google Calendar +")}${ghost(cal.outlook, "Outlook +")}</div><div style="font-family:${MONO};font-size:10px;letter-spacing:1.5px;text-transform:uppercase;color:${B.muted};margin-top:6px">${esc(t.calendar)}</div>` : ""}
</td></tr>` : ""}

${more.length ? `<tr><td style="padding:30px 26px 0">
${eyebrow(t.explore)}${h2(k.moreTitle(d.cityName ?? null))}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${more.map((x) => `<td valign="top" width="${Math.floor(100 / more.length)}%" style="padding:0 5px">
<a href="${esc(x.url)}" style="text-decoration:none;color:${N9}"><img src="${esc(x.imageUrl)}" alt="${esc(x.title)}" width="170" style="display:block;width:100%;height:auto;border-radius:12px;border:0">
<div style="font-size:13px;font-weight:600;line-height:1.3;margin-top:10px;color:${N9}">${esc(x.title)}</div>
<div style="font-family:${MONO};font-size:11px;margin-top:6px;color:${B.muted}">${x.rating ? `<span style="color:#F5B301">★</span> ${x.rating.toFixed(1)}&nbsp; ` : ""}${x.isFree ? `<span style="border:1px solid ${B.lightBlue};color:${B.lightBlue};font-weight:700;padding:1px 7px;border-radius:6px;text-transform:uppercase;letter-spacing:1px;font-size:10px">${esc(t.free)}</span>` : ""}</div>
<div style="font-size:12px;font-weight:700;color:${B.lightBlue};margin-top:8px">${esc(t.see)} →</div></a></td>`).join("")}</tr></table>
</td></tr>` : ""}

${renderCrossSellHtml(cross, eyebrow)}

${supportCard({ eyebrow: eyebrow(t.support, DIM), title: t.help, subtitle: t.waSub, waUrl, waLabel: t.whatsapp, iconsBaseUrl: d.iconsBaseUrl })}`;

  const html = renderShell({
    lang: d.lang,
    subject,
    preheader: `${k.status} · ${d.tourTitle} · ${d.refNumber}`,
    logoUrl: d.logoUrl,
    animatedLogoUrl: d.animatedLogoUrl,
    iconsBaseUrl: d.iconsBaseUrl,
    manageUrl: isActive ? d.manageUrl : null,
    waUrl,
    socials: d.contact?.socials,
    labels: { myBooking: t.myBooking, help: t.helpShort, follow: t.follow, footer: t.footer, slogan: t.slogan },
    body,
  });

  const text = [
    `${k.hero}`,
    "",
    intro,
    ...(refundLine ? [refundLine] : []),
    "",
    `${t.ref}: ${d.refNumber}`,
    `${t.tour}: ${d.tourTitle}`,
    ...(when ? [`${t.when}: ${when}`] : []),
    `${t.who}: ${people}`,
    ...(tourLang ? [`${t.lang}: ${tourLang}`] : []),
    ...(reason ? ["", `${k.reason}: ${reason}`] : []),
    ...(ctaUrl ? ["", `${k.cta}: ${ctaUrl}`] : []),
    ...(more.length ? ["", k.moreTitle(d.cityName ?? null), ...more.map((x) => `- ${x.title}: ${x.url}`)] : []),
    ...crossSellText(cross),
    ...(waUrl ? ["", `${t.whatsapp}: ${waUrl}`] : []),
    "",
    `${t.slogan} · ${t.footer}`,
  ].join("\n");

  return { subject, html, text };
}
