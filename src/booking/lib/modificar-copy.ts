/**
 * REQ-11540: «Modificar reserva» (/reserva/{token}/modificar) en los 6 idiomas del sitio, como «Mi reserva» (REQ-10604).
 * Puro: el día se arma sin `Intl` ni reloj (INC-001). El mensaje prellenado de WhatsApp sigue en español: lo lee el equipo.
 */
import type { ReservaLang } from "./reserva-extras";

export interface ModificarCopy {
  meta: string; status: string; title: string; current: string; back: string; privateNote: string;
  notOnline: string; waBtn: string; support: string;
  sec1: string; h1: string; noEvents: string; currentTag: string;
  sec2: string; h2: string; adults: string; children: string; less: string; more: string;
  saving: string; save: string; mailNote: string; genericError: string;
  messages: Record<"no_change" | "no_availability" | "min_adults" | "not_allowed" | "disabled", string>;
  weekdays: readonly string[]; months: readonly string[];
  day: (weekday: string, d: number, month: string) => string;
}

const ES: ModificarCopy = {
  meta: "Modificar reserva", status: "Modificar reserva", title: "Cambia tu fecha o personas", current: "Tu reserva actual", back: "← Volver a mi reserva", privateNote: "Este enlace es privado. No lo compartas.",
  notOnline: "Esta reserva no se puede modificar en línea por ahora. Escríbenos y te ayudamos con el cambio.", waBtn: "Cambiar fecha por WhatsApp", support: "Toca el botón y escríbenos por WhatsApp; ya lleva tu número de reserva.",
  sec1: "Fecha y horario", h1: "Elige tu nuevo horario", noEvents: "No hay otros horarios disponibles por ahora.", currentTag: "actual",
  sec2: "Personas", h2: "¿Cuántos van?", adults: "Adultos", children: "Niños", less: "Menos", more: "Más",
  saving: "Guardando…", save: "Guardar cambio  →", mailNote: "Te mandaremos la confirmación del cambio a tu correo.", genericError: "No pudimos guardar el cambio. Intenta de nuevo o escríbenos por WhatsApp.",
  messages: { no_change: "No hay cambios que guardar.", no_availability: "Ya no hay lugares suficientes en ese horario. Elige otro.", min_adults: "Esta experiencia pide más adultos por reserva.", not_allowed: "Esta reserva ya no se puede modificar en línea. Escríbenos por WhatsApp.", disabled: "Por ahora los cambios se hacen por WhatsApp." },
  weekdays: ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"],
  months: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
  day: (w, d, m) => `${w}, ${d} de ${m}`,
};

const EN: ModificarCopy = {
  meta: "Change booking", status: "Change booking", title: "Change your date or group size", current: "Your current booking", back: "← Back to my booking", privateNote: "This link is private. Don't share it.",
  notOnline: "This booking can't be changed online right now. Message us and we'll help you with the change.", waBtn: "Change date on WhatsApp", support: "Tap the button and message us on WhatsApp; your booking number is already included.",
  sec1: "Date and time", h1: "Choose your new time", noEvents: "No other times are available right now.", currentTag: "current",
  sec2: "People", h2: "How many are going?", adults: "Adults", children: "Children", less: "Fewer", more: "More",
  saving: "Saving…", save: "Save change  →", mailNote: "We'll email you the confirmation of the change.", genericError: "We couldn't save the change. Try again or message us on WhatsApp.",
  messages: { no_change: "There are no changes to save.", no_availability: "There aren't enough spots left at that time. Choose another one.", min_adults: "This experience requires more adults per booking.", not_allowed: "This booking can no longer be changed online. Message us on WhatsApp.", disabled: "For now, changes are made on WhatsApp." },
  weekdays: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  day: (w, d, m) => `${w}, ${m} ${d}`,
};

const PT: ModificarCopy = {
  meta: "Alterar reserva", status: "Alterar reserva", title: "Mude a data ou as pessoas", current: "Sua reserva atual", back: "← Voltar para minha reserva", privateNote: "Este link é privado. Não o compartilhe.",
  notOnline: "Esta reserva não pode ser alterada on-line por enquanto. Escreva para nós e ajudamos com a mudança.", waBtn: "Mudar a data pelo WhatsApp", support: "Toque no botão e fale conosco pelo WhatsApp; ele já leva o número da sua reserva.",
  sec1: "Data e horário", h1: "Escolha o novo horário", noEvents: "Não há outros horários disponíveis por enquanto.", currentTag: "atual",
  sec2: "Pessoas", h2: "Quantos vão?", adults: "Adultos", children: "Crianças", less: "Menos", more: "Mais",
  saving: "Salvando…", save: "Salvar alteração  →", mailNote: "Enviaremos a confirmação da alteração para o seu e-mail.", genericError: "Não conseguimos salvar a alteração. Tente de novo ou fale conosco pelo WhatsApp.",
  messages: { no_change: "Não há alterações para salvar.", no_availability: "Não há mais lugares suficientes nesse horário. Escolha outro.", min_adults: "Esta experiência exige mais adultos por reserva.", not_allowed: "Esta reserva já não pode ser alterada on-line. Fale conosco pelo WhatsApp.", disabled: "Por enquanto as alterações são feitas pelo WhatsApp." },
  weekdays: ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"],
  months: ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"],
  day: (w, d, m) => `${w}, ${d} de ${m}`,
};

const FR: ModificarCopy = {
  meta: "Modifier la réservation", status: "Modifier la réservation", title: "Changez la date ou le nombre de personnes", current: "Votre réservation actuelle", back: "← Retour à ma réservation", privateNote: "Ce lien est privé. Ne le partagez pas.",
  notOnline: "Cette réservation ne peut pas être modifiée en ligne pour le moment. Écrivez-nous et nous vous aidons.", waBtn: "Changer la date sur WhatsApp", support: "Touchez le bouton et écrivez-nous sur WhatsApp ; votre numéro de réservation est déjà inclus.",
  sec1: "Date et horaire", h1: "Choisissez votre nouvel horaire", noEvents: "Aucun autre horaire disponible pour le moment.", currentTag: "actuel",
  sec2: "Personnes", h2: "Combien êtes-vous ?", adults: "Adultes", children: "Enfants", less: "Moins", more: "Plus",
  saving: "Enregistrement…", save: "Enregistrer  →", mailNote: "Nous vous enverrons la confirmation du changement par e-mail.", genericError: "Impossible d'enregistrer le changement. Réessayez ou écrivez-nous sur WhatsApp.",
  messages: { no_change: "Aucun changement à enregistrer.", no_availability: "Il ne reste plus assez de places à cet horaire. Choisissez-en un autre.", min_adults: "Cette expérience demande plus d'adultes par réservation.", not_allowed: "Cette réservation ne peut plus être modifiée en ligne. Écrivez-nous sur WhatsApp.", disabled: "Pour l'instant, les changements se font sur WhatsApp." },
  weekdays: ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"],
  months: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
  day: (w, d, m) => `${w} ${d} ${m}`,
};

const DE: ModificarCopy = {
  meta: "Buchung ändern", status: "Buchung ändern", title: "Ändern Sie Datum oder Personenzahl", current: "Ihre aktuelle Buchung", back: "← Zurück zu meiner Buchung", privateNote: "Dieser Link ist privat. Teilen Sie ihn nicht.",
  notOnline: "Diese Buchung kann derzeit nicht online geändert werden. Schreiben Sie uns, wir helfen Ihnen bei der Änderung.", waBtn: "Datum per WhatsApp ändern", support: "Tippen Sie auf den Button und schreiben Sie uns auf WhatsApp; Ihre Buchungsnummer ist schon drin.",
  sec1: "Datum und Uhrzeit", h1: "Wählen Sie Ihre neue Uhrzeit", noEvents: "Derzeit sind keine anderen Termine verfügbar.", currentTag: "aktuell",
  sec2: "Personen", h2: "Wie viele kommen mit?", adults: "Erwachsene", children: "Kinder", less: "Weniger", more: "Mehr",
  saving: "Wird gespeichert…", save: "Änderung speichern  →", mailNote: "Wir schicken Ihnen die Bestätigung der Änderung per E-Mail.", genericError: "Wir konnten die Änderung nicht speichern. Versuchen Sie es noch einmal oder schreiben Sie uns auf WhatsApp.",
  messages: { no_change: "Es gibt keine Änderungen zu speichern.", no_availability: "Zu dieser Uhrzeit sind nicht mehr genug Plätze frei. Wählen Sie eine andere.", min_adults: "Für dieses Erlebnis braucht es mehr Erwachsene pro Buchung.", not_allowed: "Diese Buchung kann nicht mehr online geändert werden. Schreiben Sie uns auf WhatsApp.", disabled: "Änderungen laufen vorerst über WhatsApp." },
  weekdays: ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"],
  months: ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"],
  day: (w, d, m) => `${w}, ${d}. ${m}`,
};

const IT: ModificarCopy = {
  meta: "Modifica prenotazione", status: "Modifica prenotazione", title: "Cambia la data o le persone", current: "La tua prenotazione attuale", back: "← Torna alla mia prenotazione", privateNote: "Questo link è privato. Non condividerlo.",
  notOnline: "Al momento questa prenotazione non si può modificare online. Scrivici e ti aiutiamo con il cambio.", waBtn: "Cambia data su WhatsApp", support: "Tocca il pulsante e scrivici su WhatsApp; il numero di prenotazione è già incluso.",
  sec1: "Data e orario", h1: "Scegli il nuovo orario", noEvents: "Al momento non ci sono altri orari disponibili.", currentTag: "attuale",
  sec2: "Persone", h2: "Quanti siete?", adults: "Adulti", children: "Bambini", less: "Meno", more: "Più",
  saving: "Salvataggio…", save: "Salva modifica  →", mailNote: "Ti invieremo la conferma della modifica via e-mail.", genericError: "Non è stato possibile salvare la modifica. Riprova o scrivici su WhatsApp.",
  messages: { no_change: "Non ci sono modifiche da salvare.", no_availability: "Non ci sono più posti sufficienti in quell'orario. Scegline un altro.", min_adults: "Questa esperienza richiede più adulti per prenotazione.", not_allowed: "Questa prenotazione non si può più modificare online. Scrivici su WhatsApp.", disabled: "Per ora le modifiche si fanno su WhatsApp." },
  weekdays: ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"],
  months: ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"],
  day: (w, d, m) => `${w} ${d} ${m}`,
};

const COPY: Record<ReservaLang, ModificarCopy> = { es: ES, en: EN, pt: PT, fr: FR, de: DE, it: IT };

// REQ-11540
export function modificarCopy(lang: ReservaLang): ModificarCopy {
  return COPY[lang] ?? ES;
}

/** «2026-11-12» → «jueves, 12 de noviembre» en el idioma dado, sin Intl (INC-001). */
// REQ-11540
export function dayLabelIn(t: ModificarCopy, ymd: string): string {
  const [y, m, d] = ymd.slice(0, 10).split("-").map(Number);
  const weekday = t.weekdays[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return t.day(weekday, d, t.months[m - 1]);
}
