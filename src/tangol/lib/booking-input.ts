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
    ...(p.birthDate ? { birthDate: `${p.birthDate}T00:00:00` } : {}), // REQ-11769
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

/**
 * REQ-11300: formato de MakeBooking que Tangol confirma (matriz G6 del 11-12-2026, corridas 48900540928, 48900846341,
 * 48900950356 y 48901050176): Type 4 con TourId = id del servicio de la opción (lo trae ListTourRate, no el id del
 * tour), TourOption/TourOptionCode vacíos, QuotationDate del momento con «-03:00», TourDate con la hora de salida y
 * «-03:00», adultos en Sgl, SupplierId «0», Timestamp y ResellerId «CUENTA» (la pasarela pone el código de cliente,
 * REQ-11292). Recogida y hora son opcionales (confirmó sin ellas); el hotel del viajero va como PickUpLocation.
 */
export interface FormatoTangol {
  /** `serviceId` de la tarifa de la opción (`parseTourRates`). */
  serviceId: number;
  /** Hora de salida de la opción, «HH:MM» (opcional). */
  startTime?: string | null;
  now: Date;
}

const BUENOS_AIRES = "-03:00";
const pad = (n: number) => String(n).padStart(2, "0");
/** Fecha y hora de Buenos Aires (UTC−3) en el formato del ejemplo de Tangol. */
// REQ-11300
export function ahoraBuenosAires(now: Date): string {
  const d = new Date(now.getTime() - 3 * 3600e3);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}${BUENOS_AIRES}`;
}

/**
 * REQ-11320: viajero como el ejemplo de Hernán (11-12-2026), que es lo único que Tangol acepta EN REAL (prueba real
 * OX2517, corrida 48935455590): BirthDate y fechas del documento puestas, Email, Phone y Hotel; DocType, DocNumber,
 * Gender y Nationality VACÍOS. Sin fechas, Tangol real falla con «SqlTransaction se completó; ya no se puede utilizar»;
 * con documento/género/nacionalidad llenos, «No se puede encontrar el valor solicitado». En ModoTest no valida nada.
 * El sitio no pide documento: sus fechas van de referencia. La de nacimiento es la real (REQ-11769); la de referencia solo cubre reservas anteriores.
 */
const NACIMIENTO_REFERENCIA = { ADU: "1990-01-01T00:00:00", CHD: "2018-01-01T00:00:00", INF: "2025-01-01T00:00:00" } as const;
const DOC_EMISION = "2020-01-01T00:00:00";
const DOC_VENCIMIENTO = "2030-01-01T00:00:00";
const HOTEL_REFERENCIA = "TravelerHotel";
// REQ-11320
export function viajeroTangolReal(t: TravellerInput, contacto: { email: string; phone?: string }, hotel: string | undefined): TravellerInput {
  const { docType: _dt, docNumber: _dn, gender: _g, nationality: _na, ...base } = t;
  return {
    ...base,
    birthDate: t.birthDate ?? NACIMIENTO_REFERENCIA[t.ageBand],
    docIssuedDate: t.docIssuedDate ?? DOC_EMISION,
    docExpirationDate: t.docExpirationDate ?? DOC_VENCIMIENTO,
    email: t.email ?? contacto.email,
    ...(t.phone ?? contacto.phone ? { phone: (t.phone ?? contacto.phone) as string } : {}),
    hotel: (t.hotel?.trim() || hotel || HOTEL_REFERENCIA).slice(0, 200),
  };
}

// REQ-11300
export function conFormatoTangol(input: MakeBookingInput, f: FormatoTangol): MakeBookingInput {
  if (!Number.isInteger(f.serviceId) || f.serviceId <= 0) throw new Error("Tangol: la opción no tiene id de servicio en las tarifas");
  const ahora = ahoraBuenosAires(f.now);
  const hora = f.startTime && /^\d{2}:\d{2}$/.test(f.startTime) ? f.startTime : undefined;
  const hotel = input.travellers.find((t) => t.hotel?.trim())?.hotel?.trim();
  const { optionName: _n, ...tour } = input.tour;
  return {
    ...input,
    travellers: input.travellers.map((t) => viajeroTangolReal(t, { email: input.contactEmail, phone: input.contactPhone }, hotel)), // REQ-11320
    tour: {
      ...tour,
      tourId: f.serviceId,
      type: 4,
      optionIn: "none",
      paxIn: "sgl",
      quotationDate: ahora,
      ...(hora ? { time: hora } : {}),
      ...(hotel ? { pickUpLocation: hotel.slice(0, 200) } : {}),
      tangolFormat: { offset: BUENOS_AIRES, resellerId: "CUENTA", supplierId: "0", timestamp: ahora, externalReference: input.bookingReference },
    },
  };
}
