/** Cómo se aparta un tour desde su ficha. Funciones puras (gate 3 y 4 de la auditoría de diseño, nov 2026). */
import { LO_QUIERO } from "@/ficha/lib/lo-quiero"; // REQ-11788
import { advisorConfirmation } from "@/ficha/lib/payment-copy";
export type BookingMode = "advisor" | "calendar";

/** Con `BOOKINGS_ENABLED` apagado se aparta con un asesor por WhatsApp; encendido, con el calendario. */
export function bookingMode(bookingsEnabled: boolean): BookingMode {
  return bookingsEnabled ? "calendar" : "advisor";
}

/** Dónde va la franja de transporte en la ficha: bajo el botón del asesor o bajo el calendario. */
// REQ-009
export function crossSellSlot(mode: BookingMode): "under-advisor" | "under-calendar" {
  return mode === "calendar" ? "under-calendar" : "under-advisor";
}

/** Mensaje que se abre en WhatsApp para apartar el tour. */
export function advisorText(title: string, lang: string): string {
  const t = title.trim();
  if (lang === "es") return t ? `Hola Travel Puzzle, quiero apartar el tour «${t}».` : "Hola Travel Puzzle, quiero apartar un tour.";
  return t ? `Hi Travel Puzzle, I'd like to book the tour «${t}».` : "Hi Travel Puzzle, I'd like to book a tour.";
}

export function priceText(price: number, currency: string, freeLabel: string): string {
  return price > 0 ? `${currency} ${price}` : freeLabel;
}

interface BookingCopy {
  advisorTitle: string;
  advisorSub: string;
  advisorCta: string;
  barCta: (m: BookingMode) => string;
}

const ES: BookingCopy = {
  advisorTitle: "Apártalo por WhatsApp",
  advisorSub: advisorConfirmation("es"), // REQ-10653: plazo único de confirmación
  advisorCta: "Escribir por WhatsApp",
  barCta: (m: BookingMode) => (m === "advisor" ? "Apartar por WhatsApp" : LO_QUIERO.es),
};

const EN: BookingCopy = {
  advisorTitle: "Book it on WhatsApp",
  advisorSub: advisorConfirmation("en"), // REQ-10653
  advisorCta: "Message us on WhatsApp",
  barCta: (m) => (m === "advisor" ? "Book on WhatsApp" : LO_QUIERO.en),
};

// REQ-11427 REQ-11527: pt/fr/de/it (antes caían al inglés).
const OTROS: Record<string, BookingCopy> = {
  pt: { advisorTitle: "Reserve pelo WhatsApp", advisorSub: advisorConfirmation("pt"), advisorCta: "Escrever pelo WhatsApp", barCta: (m) => (m === "advisor" ? "Reservar pelo WhatsApp" : LO_QUIERO.pt) },
  fr: { advisorTitle: "Réservez sur WhatsApp", advisorSub: advisorConfirmation("fr"), advisorCta: "Écrire sur WhatsApp", barCta: (m) => (m === "advisor" ? "Réserver sur WhatsApp" : LO_QUIERO.fr) },
  de: { advisorTitle: "Per WhatsApp buchen", advisorSub: advisorConfirmation("de"), advisorCta: "Per WhatsApp schreiben", barCta: (m) => (m === "advisor" ? "Per WhatsApp buchen" : LO_QUIERO.de) },
  it: { advisorTitle: "Prenota su WhatsApp", advisorSub: advisorConfirmation("it"), advisorCta: "Scrivi su WhatsApp", barCta: (m) => (m === "advisor" ? "Prenota su WhatsApp" : LO_QUIERO.it) },
};

export function bookingCopy(lang: string): BookingCopy {
  return lang === "es" ? ES : OTROS[lang] ?? EN;
}

