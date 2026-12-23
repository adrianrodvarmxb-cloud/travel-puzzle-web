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
  advisorTitle: "Apártalo con un asesor",
  advisorSub: advisorConfirmation("es"), // REQ-10653: plazo único de confirmación
  advisorCta: "Hablar con un asesor",
  barCta: (m: BookingMode) => (m === "advisor" ? "Apartar con un asesor" : LO_QUIERO.es),
};

const EN: BookingCopy = {
  advisorTitle: "Book it with an advisor",
  advisorSub: advisorConfirmation("en"), // REQ-10653
  advisorCta: "Talk to an advisor",
  barCta: (m) => (m === "advisor" ? "Book with an advisor" : LO_QUIERO.en),
};

// REQ-11427 REQ-11527: pt/fr/de/it (antes caían al inglés).
const OTROS: Record<string, BookingCopy> = {
  pt: { advisorTitle: "Reserve com um consultor", advisorSub: advisorConfirmation("pt"), advisorCta: "Falar com um consultor", barCta: (m) => (m === "advisor" ? "Reservar com um consultor" : LO_QUIERO.pt) },
  fr: { advisorTitle: "Réservez avec un conseiller", advisorSub: advisorConfirmation("fr"), advisorCta: "Parler à un conseiller", barCta: (m) => (m === "advisor" ? "Réserver avec un conseiller" : LO_QUIERO.fr) },
  de: { advisorTitle: "Mit einem Berater buchen", advisorSub: advisorConfirmation("de"), advisorCta: "Mit einem Berater sprechen", barCta: (m) => (m === "advisor" ? "Mit einem Berater buchen" : LO_QUIERO.de) },
  it: { advisorTitle: "Prenota con un consulente", advisorSub: advisorConfirmation("it"), advisorCta: "Parla con un consulente", barCta: (m) => (m === "advisor" ? "Prenota con un consulente" : LO_QUIERO.it) },
};

export function bookingCopy(lang: string): BookingCopy {
  return lang === "es" ? ES : OTROS[lang] ?? EN;
}

