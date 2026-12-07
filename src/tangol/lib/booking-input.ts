/**
 * Ola 8, PR 4c-ii · Datos de `MakeBooking` a partir de la solicitud de Tangol guardada en `TripRequest` (G11 = A).
 * El tour sale de la nota que escribe `tangolRequestRow` («Reserva de Tangol por API (tour N, opción X)») y los
 * viajeros de su línea de máquina (REQ-11143). Si algo falta o no cuadra, null: la reserva se hace a mano y nunca se
 * inventa un nombre ni una persona. `modoTest` no se pone aquí: lo decide la pasarela (REQ-10558). Puro.
 */
import { parseTravellersLine } from "@/booking/lib/tangol-travellers";
import type { AgeBand, MakeBookingInput, TravellerInput } from "./booking";

export interface TangolRequestForBooking {
  ref: string;
  kind: string;
  date: string;
  optionId: string | null;
  optionName: string | null;
  adults: number;
  children: number;
  infants: number;
  email: string;
  phone: string;
  hotel: string;
  comments: string;
  language: string;
  notes: string;
}

const TOUR_NOTE = /Reserva de Tangol por API \(tour (\d+), opción ([^)]+)\)/;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const BAND: Record<"adult" | "child" | "infant", AgeBand> = { adult: "ADU", child: "CHD", infant: "INF" };
/** Tangol cotiza en USD (G2 = B): moneda del tour USD = 1. */
const USD_TOUR = 1 as const;

/** Marca única de la reserva de Tangol en `OctoBooking.uuid` (un solo intento por solicitud). */
// REQ-10566
export function tangolBookingUuid(ref: string): string {
  return `tangol:${ref}`;
}

// REQ-10566
export function tangolBookingInput(r: TangolRequestForBooking): MakeBookingInput | null {
  if (r.kind !== "reserva" || !r.optionId || !ISO_DAY.test(r.date)) return null;
  const m = TOUR_NOTE.exec(r.notes);
  const tourId = m ? Number(m[1]) : NaN;
  if (!Number.isInteger(tourId) || tourId <= 0) return null;
  const people = parseTravellersLine(r.notes);
  if (!people) return null;
  const count = (k: "adult" | "child" | "infant") => people.filter((p) => p.kind === k).length;
  if (count("adult") !== r.adults || count("child") !== r.children || count("infant") !== r.infants) return null;

  const en = r.language === "en";
  const hotel = r.hotel.trim();
  const travellers: TravellerInput[] = people.map((p, i) => ({
    ageBand: BAND[p.kind],
    firstName: p.firstName,
    lastName: p.lastName,
    ...(i === 0 && hotel ? { hotel } : {}),
  }));
  const comments = r.comments.trim().slice(0, 500);
  return {
    idempotencyKey: `tangol-${r.ref}`,
    bookingReference: r.ref,
    languageCode: en ? "ENG" : "ESP",
    currency: "USD",
    contactEmail: r.email,
    ...(r.phone ? { contactPhone: r.phone.slice(0, 30) } : {}),
    ...(comments ? { comments } : {}),
    travellers,
    tour: {
      tourId,
      optionCode: r.optionId,
      ...(r.optionName ? { optionName: r.optionName } : {}),
      date: r.date,
      currency: USD_TOUR,
      // TourLanguageCodes: ESP = 2, ENG = 3.
      tourLanguage: en ? 3 : 2,
    },
  };
}
