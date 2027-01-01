/**
 * REQ-10604 (decisión 26 del PO: carrito, página de reserva y página de eventos en cada idioma disponible) y REQ-300
 * (PO, 17-12-2026, «Todo, también el idioma»): textos de «Mi reserva» (/reserva/{token}) en los 6 idiomas del sitio,
 * como GetYourGuide y Viator. Puro: fechas sin `Intl` ni reloj (INC-001). Español queda idéntico a lo publicado.
 * El mensaje prellenado de WhatsApp sigue en español: lo lee el equipo (como en el carrito, REQ-11428).
 */
import type { ReservaLang } from "./reserva-extras";

type Status = "active" | "canceled" | "rejected" | "cancel_requested" | "pending_payment" | "unpaid";

interface Copy {
  statusLabel: Record<Status, string>;
  title: { active: string; canceled: string; cancel_requested: string; pay: string; failed: string };
  today: string; tomorrow: string; daysLeft: (n: number) => string;
  hello: (name: string) => string;
  pay: string; payNote: string; changed: string;
  refLabel: string; confirmed: string; when: string; who: string; language: string;
  secBooking: string; detailsTitle: string;
  rows: { tour: string; provider: string; date: string; duration: string; tourLang: string; people: string; meeting: string };
  directions: string; addCal: string;
  secChanges: string; changeTitle: string; changeBtn: string; changeWa: string;
  secCancel: string; cancelTitle: string; freeCancel: string; paidRule: string; refundYes: string; refundNo: string;
  cannotCancel: string; offline: string;
  secAccount: string; accountTitle: string; accountText: string; accountBtn: string;
  secSupport: string; supportTitle: string; supportText: string; supportAria: string;
  privateNote: string;
  trip: { title: string; text: string; btn: string };
  cancelUi: { btn: string; sure: string; yes: string; sending: string; no: string; done: string; requested: string; error: string };
  months: readonly string[];
  people: (a: number, c: number) => string;
  langNames: Record<string, string>;
  dateFmt: (d: number, month: string, y: string, time: string) => string;
}

const ES: Copy = {
  statusLabel: { active: "Reserva confirmada", canceled: "Reserva cancelada", rejected: "Reserva rechazada", cancel_requested: "Cancelación en proceso", pending_payment: "Pago pendiente", unpaid: "Pago pendiente" },
  title: { active: "¡Tu lugar está apartado!", canceled: "Tu reserva quedó cancelada", cancel_requested: "Recibimos tu cancelación", pay: "Falta completar tu pago", failed: "Tu reserva no pudo confirmarse" },
  today: "¡Es hoy!", tomorrow: "¡Es mañana!", daysLeft: (n) => `Faltan ${n} días`,
  hello: (n) => `Hola ${n}:`,
  pay: "Completar el pago", payNote: "El pago se hace en una página segura aparte. Si el enlace venció hace poco, te damos uno nuevo.", changed: "✓ Guardamos tu cambio. Te mandamos la confirmación por correo.",
  refLabel: "Número de reserva", confirmed: "Confirmada", when: "Cuándo", who: "Quiénes", language: "Idioma",
  secBooking: "Tu reserva", detailsTitle: "Detalles de tu reserva",
  rows: { tour: "Tour", provider: "Organiza", date: "Fecha y hora", duration: "Duración", tourLang: "Idioma del tour", people: "Personas", meeting: "Punto de encuentro" },
  directions: "Cómo llegar ↗", addCal: "Agrégalo a tu calendario",
  secChanges: "Cambios", changeTitle: "¿Necesitas otra fecha u horario?", changeBtn: "Cambiar fecha o personas", changeWa: "Cambiar fecha por WhatsApp",
  secCancel: "Cancelar", cancelTitle: "¿Ya no puedes ir?", freeCancel: "Cancela para liberar tu lugar para otro viajero. No tiene costo.",
  paidRule: "Cancelación gratis con reembolso hasta 24 h antes del tour; después, sin reembolso.",
  refundYes: "Faltan más de 24 h: si cancelas ahora, el reembolso de lo pagado es automático.", refundNo: "Faltan menos de 24 h: si cancelas ahora no hay reembolso.",
  cannotCancel: "Esta reserva ya no se puede cancelar en línea. Si no puedes asistir, escríbenos.", offline: "No pudimos consultar el estado con el organizador. Intenta de nuevo en unos minutos.",
  secAccount: "Tu cuenta", accountTitle: "Guarda tus reservas en tu cuenta", accountText: "Opcional: entra con el mismo correo de esta reserva y ve todas tus reservas juntas. Sin contraseñas.", accountBtn: "Entrar a mi cuenta",
  secSupport: "Soporte", supportTitle: "¿Dudas? Estamos para ayudarte", supportText: "Toca el botón y escríbenos por WhatsApp; ya lleva tu número de reserva.", supportAria: "Escríbenos por WhatsApp",
  privateNote: "Este enlace es privado. No lo compartas.",
  trip: { title: "Arma el resto de tu viaje", text: "Traslado del aeropuerto, eSIM y transporte, con tu fecha ya escrita. Cada pieza dice quién la cobra.", btn: "Armar mi viaje" },
  cancelUi: { btn: "Cancelar mi reserva", sure: "¿Seguro que quieres cancelar? Tu lugar se libera para otro viajero y no se puede deshacer.", yes: "Sí, cancelar →", sending: "Cancelando…", no: "No, conservarla", done: "Listo, tu reserva quedó cancelada.", requested: "Recibimos tu cancelación. Nuestro equipo la confirma y te avisamos por correo.", error: "No pudimos cancelar en este momento. Intenta de nuevo o escríbenos por WhatsApp." },
  months: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
  people: (a, c) => [`${a} ${a === 1 ? "adulto" : "adultos"}`, c ? `${c} ${c === 1 ? "niño" : "niños"}` : ""].filter(Boolean).join(", "),
  langNames: { Spanish: "Español", English: "Inglés", French: "Francés", German: "Alemán", Italian: "Italiano", Portuguese: "Portugués" },
  dateFmt: (d, m, y, t) => `${d} de ${m} de ${y}, ${t}`,
};

const EN: Copy = {
  statusLabel: { active: "Booking confirmed", canceled: "Booking canceled", rejected: "Booking declined", cancel_requested: "Cancellation in progress", pending_payment: "Payment pending", unpaid: "Payment pending" },
  title: { active: "Your spot is booked!", canceled: "Your booking was canceled", cancel_requested: "We got your cancellation", pay: "Your payment is pending", failed: "Your booking couldn't be confirmed" },
  today: "It's today!", tomorrow: "It's tomorrow!", daysLeft: (n) => `${n} days to go`,
  hello: (n) => `Hi ${n}:`,
  pay: "Complete payment", payNote: "Payment happens on a separate secure page. If the link expired recently, we'll give you a new one.", changed: "✓ We saved your change. We've emailed you the confirmation.",
  refLabel: "Booking number", confirmed: "Confirmed", when: "When", who: "Who", language: "Language",
  secBooking: "Your booking", detailsTitle: "Booking details",
  rows: { tour: "Tour", provider: "Organized by", date: "Date and time", duration: "Duration", tourLang: "Tour language", people: "People", meeting: "Meeting point" },
  directions: "Get directions ↗", addCal: "Add it to your calendar",
  secChanges: "Changes", changeTitle: "Need another date or time?", changeBtn: "Change date or people", changeWa: "Change date on WhatsApp",
  secCancel: "Cancel", cancelTitle: "Can't make it?", freeCancel: "Cancel to free up your spot for another traveler. It's free.",
  paidRule: "Free cancellation with a refund up to 24 h before the tour; after that, no refund.",
  refundYes: "More than 24 h to go: if you cancel now, the refund of what you paid is automatic.", refundNo: "Less than 24 h to go: if you cancel now there's no refund.",
  cannotCancel: "This booking can no longer be canceled online. If you can't make it, message us.", offline: "We couldn't check the status with the organizer. Please try again in a few minutes.",
  secAccount: "Your account", accountTitle: "Keep your bookings in your account", accountText: "Optional: sign in with the email of this booking and see all your bookings together. No passwords.", accountBtn: "Sign in to my account",
  secSupport: "Support", supportTitle: "Questions? We're here to help", supportText: "Tap the button and message us on WhatsApp; it already includes your booking number.", supportAria: "Message us on WhatsApp",
  privateNote: "This link is private. Don't share it.",
  trip: { title: "Plan the rest of your trip", text: "Airport transfer, eSIM and transport, with your date already filled in. Each piece says who charges it.", btn: "Plan my trip" },
  cancelUi: { btn: "Cancel my booking", sure: "Are you sure you want to cancel? Your spot goes to another traveler and this can't be undone.", yes: "Yes, cancel →", sending: "Canceling…", no: "No, keep it", done: "Done, your booking is canceled.", requested: "We got your cancellation. Our team will confirm it and email you.", error: "We couldn't cancel right now. Try again or message us on WhatsApp." },
  months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  people: (a, c) => [`${a} ${a === 1 ? "adult" : "adults"}`, c ? `${c} ${c === 1 ? "child" : "children"}` : ""].filter(Boolean).join(", "),
  langNames: {},
  dateFmt: (d, m, y, t) => `${m} ${d}, ${y}, ${t}`,
};

const PT: Copy = {
  statusLabel: { active: "Reserva confirmada", canceled: "Reserva cancelada", rejected: "Reserva recusada", cancel_requested: "Cancelamento em andamento", pending_payment: "Pagamento pendente", unpaid: "Pagamento pendente" },
  title: { active: "Seu lugar está reservado!", canceled: "Sua reserva foi cancelada", cancel_requested: "Recebemos seu cancelamento", pay: "Falta concluir o pagamento", failed: "Não foi possível confirmar sua reserva" },
  today: "É hoje!", tomorrow: "É amanhã!", daysLeft: (n) => `Faltam ${n} dias`,
  hello: (n) => `Olá, ${n}:`,
  pay: "Concluir o pagamento", payNote: "O pagamento é feito em uma página segura à parte. Se o link venceu há pouco, enviamos um novo.", changed: "✓ Salvamos sua alteração. Enviamos a confirmação por e-mail.",
  refLabel: "Número da reserva", confirmed: "Confirmada", when: "Quando", who: "Quem", language: "Idioma",
  secBooking: "Sua reserva", detailsTitle: "Detalhes da reserva",
  rows: { tour: "Tour", provider: "Organiza", date: "Data e hora", duration: "Duração", tourLang: "Idioma do tour", people: "Pessoas", meeting: "Ponto de encontro" },
  directions: "Como chegar ↗", addCal: "Adicione à sua agenda",
  secChanges: "Alterações", changeTitle: "Precisa de outra data ou horário?", changeBtn: "Alterar data ou pessoas", changeWa: "Alterar data pelo WhatsApp",
  secCancel: "Cancelar", cancelTitle: "Não pode mais ir?", freeCancel: "Cancele para liberar seu lugar para outro viajante. Não tem custo.",
  paidRule: "Cancelamento grátis com reembolso até 24 h antes do tour; depois, sem reembolso.",
  refundYes: "Faltam mais de 24 h: se cancelar agora, o reembolso do valor pago é automático.", refundNo: "Faltam menos de 24 h: se cancelar agora, não há reembolso.",
  cannotCancel: "Esta reserva não pode mais ser cancelada online. Se não puder ir, fale conosco.", offline: "Não conseguimos consultar o status com o organizador. Tente de novo em alguns minutos.",
  secAccount: "Sua conta", accountTitle: "Guarde suas reservas na sua conta", accountText: "Opcional: entre com o mesmo e-mail desta reserva e veja todas as suas reservas juntas. Sem senhas.", accountBtn: "Entrar na minha conta",
  secSupport: "Suporte", supportTitle: "Dúvidas? Estamos aqui para ajudar", supportText: "Toque no botão e fale conosco pelo WhatsApp; a mensagem já leva o número da reserva.", supportAria: "Fale conosco pelo WhatsApp",
  privateNote: "Este link é privado. Não o compartilhe.",
  trip: { title: "Monte o resto da sua viagem", text: "Traslado do aeroporto, eSIM e transporte, com sua data já preenchida. Cada item diz quem cobra.", btn: "Montar minha viagem" },
  cancelUi: { btn: "Cancelar minha reserva", sure: "Tem certeza de que quer cancelar? Seu lugar fica livre para outro viajante e não dá para desfazer.", yes: "Sim, cancelar →", sending: "Cancelando…", no: "Não, manter", done: "Pronto, sua reserva foi cancelada.", requested: "Recebemos seu cancelamento. Nossa equipe confirma e avisamos por e-mail.", error: "Não conseguimos cancelar agora. Tente de novo ou fale conosco pelo WhatsApp." },
  months: ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"],
  people: (a, c) => [`${a} ${a === 1 ? "adulto" : "adultos"}`, c ? `${c} ${c === 1 ? "criança" : "crianças"}` : ""].filter(Boolean).join(", "),
  langNames: { Spanish: "Espanhol", English: "Inglês", French: "Francês", German: "Alemão", Italian: "Italiano", Portuguese: "Português" },
  dateFmt: (d, m, y, t) => `${d} de ${m} de ${y}, ${t}`,
};

const FR: Copy = {
  statusLabel: { active: "Réservation confirmée", canceled: "Réservation annulée", rejected: "Réservation refusée", cancel_requested: "Annulation en cours", pending_payment: "Paiement en attente", unpaid: "Paiement en attente" },
  title: { active: "Votre place est réservée !", canceled: "Votre réservation a été annulée", cancel_requested: "Nous avons reçu votre annulation", pay: "Votre paiement est en attente", failed: "Votre réservation n'a pas pu être confirmée" },
  today: "C'est aujourd'hui !", tomorrow: "C'est demain !", daysLeft: (n) => `Plus que ${n} jours`,
  hello: (n) => `Bonjour ${n} :`,
  pay: "Finaliser le paiement", payNote: "Le paiement se fait sur une page sécurisée à part. Si le lien a expiré récemment, nous vous en donnons un nouveau.", changed: "✓ Votre modification est enregistrée. Nous vous avons envoyé la confirmation par e-mail.",
  refLabel: "Numéro de réservation", confirmed: "Confirmée", when: "Quand", who: "Qui", language: "Langue",
  secBooking: "Votre réservation", detailsTitle: "Détails de la réservation",
  rows: { tour: "Visite", provider: "Organisé par", date: "Date et heure", duration: "Durée", tourLang: "Langue de la visite", people: "Personnes", meeting: "Point de rendez-vous" },
  directions: "Itinéraire ↗", addCal: "Ajoutez-la à votre agenda",
  secChanges: "Modifications", changeTitle: "Besoin d'une autre date ou d'un autre horaire ?", changeBtn: "Changer la date ou les personnes", changeWa: "Changer la date sur WhatsApp",
  secCancel: "Annuler", cancelTitle: "Vous ne pouvez plus venir ?", freeCancel: "Annulez pour libérer votre place pour un autre voyageur. C'est gratuit.",
  paidRule: "Annulation gratuite avec remboursement jusqu'à 24 h avant la visite ; ensuite, aucun remboursement.",
  refundYes: "Plus de 24 h avant : si vous annulez maintenant, le remboursement de ce que vous avez payé est automatique.", refundNo: "Moins de 24 h avant : si vous annulez maintenant, il n'y a pas de remboursement.",
  cannotCancel: "Cette réservation ne peut plus être annulée en ligne. Si vous ne pouvez pas venir, écrivez-nous.", offline: "Nous n'avons pas pu vérifier le statut auprès de l'organisateur. Réessayez dans quelques minutes.",
  secAccount: "Votre compte", accountTitle: "Gardez vos réservations dans votre compte", accountText: "Facultatif : connectez-vous avec l'e-mail de cette réservation et retrouvez toutes vos réservations. Sans mot de passe.", accountBtn: "Me connecter",
  secSupport: "Assistance", supportTitle: "Des questions ? Nous sommes là pour vous aider", supportText: "Touchez le bouton et écrivez-nous sur WhatsApp ; le message contient déjà votre numéro de réservation.", supportAria: "Écrivez-nous sur WhatsApp",
  privateNote: "Ce lien est privé. Ne le partagez pas.",
  trip: { title: "Organisez le reste de votre voyage", text: "Transfert aéroport, eSIM et transports, avec votre date déjà indiquée. Chaque élément indique qui le facture.", btn: "Organiser mon voyage" },
  cancelUi: { btn: "Annuler ma réservation", sure: "Voulez-vous vraiment annuler ? Votre place sera libérée pour un autre voyageur et c'est irréversible.", yes: "Oui, annuler →", sending: "Annulation…", no: "Non, la garder", done: "C'est fait, votre réservation est annulée.", requested: "Nous avons reçu votre annulation. Notre équipe la confirme et vous prévient par e-mail.", error: "Impossible d'annuler pour le moment. Réessayez ou écrivez-nous sur WhatsApp." },
  months: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
  people: (a, c) => [`${a} ${a === 1 ? "adulte" : "adultes"}`, c ? `${c} ${c === 1 ? "enfant" : "enfants"}` : ""].filter(Boolean).join(", "),
  langNames: { Spanish: "Espagnol", English: "Anglais", French: "Français", German: "Allemand", Italian: "Italien", Portuguese: "Portugais" },
  dateFmt: (d, m, y, t) => `${d} ${m} ${y}, ${t}`,
};

const IT: Copy = {
  statusLabel: { active: "Prenotazione confermata", canceled: "Prenotazione annullata", rejected: "Prenotazione rifiutata", cancel_requested: "Annullamento in corso", pending_payment: "Pagamento in sospeso", unpaid: "Pagamento in sospeso" },
  title: { active: "Il tuo posto è prenotato!", canceled: "La tua prenotazione è stata annullata", cancel_requested: "Abbiamo ricevuto il tuo annullamento", pay: "Manca il pagamento", failed: "Non è stato possibile confermare la prenotazione" },
  today: "È oggi!", tomorrow: "È domani!", daysLeft: (n) => `Mancano ${n} giorni`,
  hello: (n) => `Ciao ${n}:`,
  pay: "Completa il pagamento", payNote: "Il pagamento avviene in una pagina sicura a parte. Se il link è scaduto da poco, te ne diamo uno nuovo.", changed: "✓ Abbiamo salvato la modifica. Ti abbiamo inviato la conferma via e-mail.",
  refLabel: "Numero di prenotazione", confirmed: "Confermata", when: "Quando", who: "Chi", language: "Lingua",
  secBooking: "La tua prenotazione", detailsTitle: "Dettagli della prenotazione",
  rows: { tour: "Tour", provider: "Organizzato da", date: "Data e ora", duration: "Durata", tourLang: "Lingua del tour", people: "Persone", meeting: "Punto d'incontro" },
  directions: "Come arrivare ↗", addCal: "Aggiungilo al calendario",
  secChanges: "Modifiche", changeTitle: "Ti serve un'altra data o un altro orario?", changeBtn: "Cambia data o persone", changeWa: "Cambia data su WhatsApp",
  secCancel: "Annulla", cancelTitle: "Non puoi più andare?", freeCancel: "Annulla per liberare il tuo posto per un altro viaggiatore. Non costa nulla.",
  paidRule: "Cancellazione gratuita con rimborso fino a 24 h prima del tour; dopo, nessun rimborso.",
  refundYes: "Mancano più di 24 h: se annulli ora, il rimborso di quanto pagato è automatico.", refundNo: "Mancano meno di 24 h: se annulli ora non c'è rimborso.",
  cannotCancel: "Questa prenotazione non si può più annullare online. Se non puoi andare, scrivici.", offline: "Non siamo riusciti a verificare lo stato con l'organizzatore. Riprova tra qualche minuto.",
  secAccount: "Il tuo account", accountTitle: "Salva le prenotazioni nel tuo account", accountText: "Facoltativo: accedi con l'e-mail di questa prenotazione e vedi tutte le tue prenotazioni insieme. Senza password.", accountBtn: "Accedi al mio account",
  secSupport: "Assistenza", supportTitle: "Domande? Siamo qui per aiutarti", supportText: "Tocca il pulsante e scrivici su WhatsApp; il messaggio contiene già il numero di prenotazione.", supportAria: "Scrivici su WhatsApp",
  privateNote: "Questo link è privato. Non condividerlo.",
  trip: { title: "Organizza il resto del viaggio", text: "Transfer dall'aeroporto, eSIM e trasporti, con la data già inserita. Ogni elemento indica chi lo addebita.", btn: "Organizza il mio viaggio" },
  cancelUi: { btn: "Annulla la prenotazione", sure: "Vuoi davvero annullare? Il tuo posto passa a un altro viaggiatore e non si può tornare indietro.", yes: "Sì, annulla →", sending: "Annullamento…", no: "No, la tengo", done: "Fatto, la tua prenotazione è annullata.", requested: "Abbiamo ricevuto il tuo annullamento. Il nostro team lo conferma e ti avvisa via e-mail.", error: "Non è stato possibile annullare ora. Riprova o scrivici su WhatsApp." },
  months: ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"],
  people: (a, c) => [`${a} ${a === 1 ? "adulto" : "adulti"}`, c ? `${c} ${c === 1 ? "bambino" : "bambini"}` : ""].filter(Boolean).join(", "),
  langNames: { Spanish: "Spagnolo", English: "Inglese", French: "Francese", German: "Tedesco", Italian: "Italiano", Portuguese: "Portoghese" },
  dateFmt: (d, m, y, t) => `${d} ${m} ${y}, ${t}`,
};

const DE: Copy = {
  statusLabel: { active: "Buchung bestätigt", canceled: "Buchung storniert", rejected: "Buchung abgelehnt", cancel_requested: "Stornierung in Bearbeitung", pending_payment: "Zahlung ausstehend", unpaid: "Zahlung ausstehend" },
  title: { active: "Ihr Platz ist reserviert!", canceled: "Ihre Buchung wurde storniert", cancel_requested: "Wir haben Ihre Stornierung erhalten", pay: "Ihre Zahlung steht noch aus", failed: "Ihre Buchung konnte nicht bestätigt werden" },
  today: "Heute ist es so weit!", tomorrow: "Morgen ist es so weit!", daysLeft: (n) => `Noch ${n} Tage`,
  hello: (n) => `Hallo ${n}:`,
  pay: "Zahlung abschließen", payNote: "Die Zahlung erfolgt auf einer separaten sicheren Seite. Ist der Link gerade abgelaufen, bekommen Sie einen neuen.", changed: "✓ Ihre Änderung ist gespeichert. Die Bestätigung haben wir Ihnen per E-Mail geschickt.",
  refLabel: "Buchungsnummer", confirmed: "Bestätigt", when: "Wann", who: "Wer", language: "Sprache",
  secBooking: "Ihre Buchung", detailsTitle: "Buchungsdetails",
  rows: { tour: "Tour", provider: "Veranstalter", date: "Datum und Uhrzeit", duration: "Dauer", tourLang: "Sprache der Tour", people: "Personen", meeting: "Treffpunkt" },
  directions: "Route ↗", addCal: "Zum Kalender hinzufügen",
  secChanges: "Änderungen", changeTitle: "Brauchen Sie ein anderes Datum oder eine andere Uhrzeit?", changeBtn: "Datum oder Personen ändern", changeWa: "Datum per WhatsApp ändern",
  secCancel: "Stornieren", cancelTitle: "Sie können nicht mehr?", freeCancel: "Stornieren Sie, damit ein anderer Reisender Ihren Platz bekommt. Es ist kostenlos.",
  paidRule: "Kostenlose Stornierung mit Erstattung bis 24 h vor der Tour; danach keine Erstattung.",
  refundYes: "Noch mehr als 24 h: Wenn Sie jetzt stornierst, wird der gezahlte Betrag automatisch erstattet.", refundNo: "Weniger als 24 h: Wenn Sie jetzt stornierst, gibt es keine Erstattung.",
  cannotCancel: "Diese Buchung kann nicht mehr online storniert werden. Wenn Sie nicht kommen können, schreiben Sie uns.", offline: "Wir konnten den Status beim Veranstalter nicht abfragen. Versuchen Sie es in ein paar Minuten noch einmal.",
  secAccount: "Ihr Konto", accountTitle: "Speichern Sie Ihre Buchungen in Ihrem Konto", accountText: "Optional: Melden Sie sich mit der E-Mail dieser Buchung an und sehen Sie alle Buchungen zusammen. Ohne Passwort.", accountBtn: "In mein Konto einloggen",
  secSupport: "Support", supportTitle: "Fragen? Wir helfen Ihnen gern", supportText: "Tippen Sie auf den Button und schreiben Sie uns auf WhatsApp; die Nachricht enthält schon Ihre Buchungsnummer.", supportAria: "Schreiben Sie uns auf WhatsApp",
  privateNote: "Dieser Link ist privat. Teile ihn nicht.",
  trip: { title: "Planen Sie den Rest Ihrer Reise", text: "Flughafentransfer, eSIM und Transport, mit Ihrem Datum schon eingetragen. Bei jedem Teil steht, wer es berechnet.", btn: "Meine Reise planen" },
  cancelUi: { btn: "Buchung stornieren", sure: "Möchten Sie wirklich stornieren? Ihr Platz geht an einen anderen Reisenden, und das lässt sich nicht rückgängig machen.", yes: "Ja, stornieren →", sending: "Wird storniert…", no: "Nein, behalten", done: "Erledigt, Ihre Buchung ist storniert.", requested: "Wir haben Ihre Stornierung erhalten. Unser Team bestätigt sie und informiert Sie per E-Mail.", error: "Stornieren ist gerade nicht möglich. Versuchen Sie es noch einmal oder schreiben Sie uns auf WhatsApp." },
  months: ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"],
  people: (a, c) => [`${a} ${a === 1 ? "Erwachsener" : "Erwachsene"}`, c ? `${c} ${c === 1 ? "Kind" : "Kinder"}` : ""].filter(Boolean).join(", "),
  langNames: { Spanish: "Spanisch", English: "Englisch", French: "Französisch", German: "Deutsch", Italian: "Italienisch", Portuguese: "Portugiesisch" },
  dateFmt: (d, m, y, t) => `${d}. ${m} ${y}, ${t}`,
};

const COPY: Record<ReservaLang, Copy> = { es: ES, en: EN, pt: PT, fr: FR, it: IT, de: DE };

// REQ-10604
export function reservaCopy(lang: ReservaLang): Copy {
  return COPY[lang];
}
export type ReservaCopy = Copy;

/** Fecha, personas e idioma del tour en el idioma de la página, sin `Intl` («2026-12-28 10:00» → «28 de diciembre de 2026, 10:00»). */
// REQ-10604
export function describeIn(lang: ReservaLang, b: { eventDate: string | null; adults: number; children: number; tourLanguage: string | null }) {
  const c = COPY[lang];
  const m = b.eventDate ? /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(b.eventDate) : null;
  const when = m ? c.dateFmt(Number(m[3]), c.months[Number(m[2]) - 1], m[1], `${m[4]}:${m[5]}`) : b.eventDate;
  return {
    when: when ?? null,
    people: c.people(b.adults, b.children),
    tourLang: b.tourLanguage ? (c.langNames[b.tourLanguage] ?? b.tourLanguage) : null,
  };
}

/** Titular, etiqueta y si promete el lugar (REQ-065: solo «active»), en el idioma de la página. */
// REQ-10604
export function headlineIn(lang: ReservaLang, status: string, payHref: string | null | undefined) {
  const c = COPY[lang];
  const active = status === "active";
  const label = (c.statusLabel as Record<string, string>)[status] ?? status;
  const title = active ? c.title.active : status === "canceled" ? c.title.canceled : status === "cancel_requested" ? c.title.cancel_requested : payHref ? c.title.pay : c.title.failed;
  return { label, title, active };
}

/** REQ-934 en el idioma de la página: lo mismo que `cancelNotice` (que se queda en español para el correo). */
// REQ-10604
export function cancelNoticeIn(lang: ReservaLang, n: { summary: string; confirm: string | null }): { summary: string; confirm: string | null } {
  const c = COPY[lang];
  const map: Record<string, string> = { [ES.freeCancel]: c.freeCancel, [ES.paidRule]: c.paidRule, [ES.refundYes]: c.refundYes, [ES.refundNo]: c.refundNo };
  return { summary: map[n.summary] ?? n.summary, confirm: n.confirm === null ? null : map[n.confirm] ?? n.confirm };
}
