/** Puro · REQ-12530: textos del itinerario premium en los 6 idiomas (los de siempre siguen en la vista). */
import type { DetalleLang } from "@/acompanamiento/lib/detalle";

export interface Textos {
  dia: string; dias: string; al: string; ciudades: string; faltan: (n: number) => string; guia: string; guiaMsg: (folio: string) => string;
  comprobante: string; calendario: string; telefono: string; pdf: string; instalar: string; ios: string; sinRed: string; qr: string;
}

export const X: Record<DetalleLang, Textos> = {
  es: { dia: "Día", dias: "días", al: "al", ciudades: "Ciudades del viaje", faltan: (n) => (n === 1 ? "Falta 1 día" : `Faltan ${n} días`), guia: "Escribir a mi guía", guiaMsg: (f) => `Hola Mila, quiero escribirle a mi guía. Folio ${f}.`,
    comprobante: "Ver comprobante", calendario: "Agregar a mi calendario", telefono: "Operador el día de la actividad", pdf: "Guardar PDF", instalar: "Instalar en mi celular", ios: "En iPhone: toca Compartir y luego «Agregar a inicio».", sinRed: "Este teléfono guarda una copia para verlo sin internet.", qr: "Ábrelo en tu celular" },
  en: { dia: "Day", dias: "days", al: "to", ciudades: "Cities on this trip", faltan: (n) => (n === 1 ? "1 day to go" : `${n} days to go`), guia: "Message my guide", guiaMsg: (f) => `Hi Mila, I want to message my guide. Booking ${f}.`,
    comprobante: "View voucher", calendario: "Add to my calendar", telefono: "Operator on the day of the activity", pdf: "Save as PDF", instalar: "Install on my phone", ios: "On iPhone: tap Share, then “Add to Home Screen”.", sinRed: "This phone keeps a copy so you can see it offline.", qr: "Open it on your phone" },
  pt: { dia: "Dia", dias: "dias", al: "a", ciudades: "Cidades da viagem", faltan: (n) => (n === 1 ? "Falta 1 dia" : `Faltam ${n} dias`), guia: "Escrever ao meu guia", guiaMsg: (f) => `Olá Mila, quero escrever ao meu guia. Reserva ${f}.`,
    comprobante: "Ver comprovante", calendario: "Adicionar ao meu calendário", telefono: "Operador no dia da atividade", pdf: "Salvar PDF", instalar: "Instalar no meu celular", ios: "No iPhone: toque em Compartilhar e depois em “Adicionar à Tela de Início”.", sinRed: "Este telefone guarda uma cópia para ver sem internet.", qr: "Abra no seu celular" },
  fr: { dia: "Jour", dias: "jours", al: "au", ciudades: "Villes du voyage", faltan: (n) => (n === 1 ? "Plus qu’1 jour" : `Encore ${n} jours`), guia: "Écrire à mon guide", guiaMsg: (f) => `Bonjour Mila, je veux écrire à mon guide. Réservation ${f}.`,
    comprobante: "Voir le bon", calendario: "Ajouter à mon agenda", telefono: "Opérateur le jour de l’activité", pdf: "Enregistrer en PDF", instalar: "Installer sur mon téléphone", ios: "Sur iPhone : touchez Partager puis « Sur l’écran d’accueil ».", sinRed: "Ce téléphone garde une copie pour la consulter sans internet.", qr: "Ouvrez-le sur votre téléphone" },
  de: { dia: "Tag", dias: "Tage", al: "bis", ciudades: "Städte der Reise", faltan: (n) => (n === 1 ? "Noch 1 Tag" : `Noch ${n} Tage`), guia: "Meinem Guide schreiben", guiaMsg: (f) => `Hallo Mila, ich möchte meinem Guide schreiben. Buchung ${f}.`,
    comprobante: "Beleg ansehen", calendario: "In meinen Kalender", telefono: "Veranstalter am Tag der Aktivität", pdf: "Als PDF speichern", instalar: "Auf dem Handy installieren", ios: "iPhone: „Teilen“ antippen, dann „Zum Home-Bildschirm“.", sinRed: "Dieses Handy speichert eine Kopie, um sie ohne Internet zu sehen.", qr: "Auf dem Handy öffnen" },
  it: { dia: "Giorno", dias: "giorni", al: "al", ciudades: "Città del viaggio", faltan: (n) => (n === 1 ? "Manca 1 giorno" : `Mancano ${n} giorni`), guia: "Scrivi alla mia guida", guiaMsg: (f) => `Ciao Mila, voglio scrivere alla mia guida. Prenotazione ${f}.`,
    comprobante: "Vedi il voucher", calendario: "Aggiungi al calendario", telefono: "Operatore il giorno dell’attività", pdf: "Salva in PDF", instalar: "Installa sul telefono", ios: "Su iPhone: tocca Condividi e poi “Aggiungi a Home”.", sinRed: "Questo telefono conserva una copia per vederlo senza internet.", qr: "Aprilo sul telefono" },
};
