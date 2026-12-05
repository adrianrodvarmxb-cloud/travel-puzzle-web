/**
 * REQ-10561 · Ola 8, PR 4a: armar la reserva de Tangol (`MakeBooking`) y clasificar su respuesta. Puro: sin red,
 * sin base; el orquestador tras «held» (REQ-10565) lo usa y la pasarela (`gateway/lib/tangol-operations.js`,
 * REQ-10558) traduce este cuerpo a los nombres de Tangol y pone `ModoTest`.
 *
 * Esquema de partida: `claude/tangol-swagger-reservas-esquema-2026-11-30.md` (Proyecto «Zoefel IA»), por verificar
 * contra el swagger real en la primera prueba con `ModoTest` (REQ-10570). Enumerables de Hernán (16-11-2026, plan
 * §11): CurrencyCodes ARS=0, USD=1, BRL=2, EUR=3; LanguageCodes ESP=0, ENG=1, POR=2, FRA=3, DEU=4; AgeBands ADU=0,
 * CHD=1, INF=2; TourType SERVICE=2; RequestStatus.Status 0 = SUCCESS, 1 = ERROR.
 *
 * Nunca un neto ni una comisión: la pasarela ya los quita (REQ-10559) y aquí solo se leen los campos públicos.
 */
import type { FichaLang } from "@/ficha/lib/model";
import type { TangolHolder, TangolTraveller, TravellerKind } from "@/booking/lib/tangol-details";
import type { TangolPeople } from "@/booking/lib/tangol-steps";
import type { PayCurrency } from "@/payments/lib/checkout";

export interface MakeBookingInput {
  /** Ref de la solicitud (`TripRequest.ref`) = `BookingReference` y `ExternalReference`. */
  ref: string;
  tourExternalId: number;
  optionCode: string;
  optionName: string;
  /** Fecha del tour, `YYYY-MM-DD`. */
  date: string;
  people: TangolPeople;
  travellers: readonly TangolTraveller[];
  holder: TangolHolder;
  hotel: string;
  comments: string;
  language: FichaLang;
  /** Moneda de la cotización (G2 = B: Tangol en USD; EUR si la tarifa vino así). */
  currency: PayCurrency | string;
  quotedAt: Date;
  /** Llave del intento para la deduplicación de 24 h en la pasarela. */
  idempotencyKey: string;
}

/** Cuerpo que recibe la pasarela en `op: "makeBooking"` (camelCase; ella lo pasa a los nombres de Tangol). */
export interface MakeBookingPayload {
  bookingReference: string;
  languageCode: string;
  currency: string;
  adults: number;
  children: number;
  infants: number;
  contactEmail: string;
  contactPhone: string;
  comments: string;
  travellers: TravellerPayload[];
  tours: TourBookingPayload[];
  idempotencyKey: string;
}

export interface TravellerPayload {
  ageBand: 0 | 1 | 2;
  firstName: string;
  lastName: string;
  hotel?: string;
  email?: string;
  phone?: string;
}

export interface TourBookingPayload {
  type: number;
  tourId: string;
  tourDate: string;
  quotationDate: string;
  tourOption: string;
  tourOptionCode: string;
  currency: number;
  adults: number;
  children: number;
  infants: number;
  pickUpLocation?: string;
}

const CURRENCY_CODES: Record<string, number> = { ARS: 0, USD: 1, BRL: 2, EUR: 3 };
const LANGUAGE_CODES: Record<FichaLang, number> = { es: 0, en: 1, pt: 2, fr: 3, de: 4, it: 1 };
const AGE_BANDS: Record<TravellerKind, 0 | 1 | 2> = { adult: 0, child: 1, infant: 2 };
const TOUR_TYPE_SERVICE = 2;

// REQ-10561
export function tangolCurrencyCode(currency: string): number | null {
  return Object.hasOwn(CURRENCY_CODES, currency) ? CURRENCY_CODES[currency] : null;
}

// REQ-10561
export function tangolLanguageCode(language: FichaLang): number {
  return LANGUAGE_CODES[language] ?? 1;
}

/** Fecha-hora de Tangol sin zona: `YYYY-MM-DDTHH:mm:ss`. */
const dateTime = (d: Date) => d.toISOString().slice(0, 19);

// REQ-10561
export function buildMakeBooking(i: MakeBookingInput): MakeBookingPayload {
  const esperados = i.people.adults + i.people.children + i.people.infants;
  const conteo = { adult: 0, child: 0, infant: 0 };
  for (const t of i.travellers) conteo[t.kind]++;
  if (i.travellers.length !== esperados || conteo.adult !== i.people.adults || conteo.child !== i.people.children || conteo.infant !== i.people.infants) {
    throw new Error(`MakeBooking: los viajeros (${i.travellers.length}) no cuadran con las personas (${esperados})`);
  }
  const currencyCode = tangolCurrencyCode(i.currency);
  if (currencyCode === null) throw new Error(`MakeBooking: moneda ${i.currency} sin código de Tangol`);
  const hotel = i.hotel.trim();

  const travellers: TravellerPayload[] = i.travellers.map((t, n) => {
    const out: TravellerPayload = { ageBand: AGE_BANDS[t.kind], firstName: t.firstName, lastName: t.lastName };
    if (hotel) out.hotel = hotel;
    if (n === 0) {
      out.email = i.holder.email;
      out.phone = i.holder.phone;
    }
    return out;
  });

  const tour: TourBookingPayload = {
    type: TOUR_TYPE_SERVICE,
    tourId: String(i.tourExternalId),
    tourDate: `${i.date}T00:00:00`,
    quotationDate: dateTime(i.quotedAt),
    tourOption: i.optionName,
    tourOptionCode: i.optionCode,
    currency: currencyCode,
    adults: i.people.adults,
    children: i.people.children,
    infants: i.people.infants,
  };
  if (hotel) tour.pickUpLocation = hotel;

  return {
    bookingReference: i.ref,
    languageCode: String(tangolLanguageCode(i.language)),
    currency: i.currency,
    adults: i.people.adults,
    children: i.people.children,
    infants: i.people.infants,
    contactEmail: i.holder.email,
    contactPhone: i.holder.phone,
    comments: i.comments,
    travellers,
    tours: [tour],
    idempotencyKey: i.idempotencyKey,
  };
}

export type MakeBookingOutcome =
  | { kind: "confirmed"; confirmation: string; reference: string | null; total: number | null; currency: string | null; modoTest: boolean }
  | { kind: "rejected"; code: string; message: string; modoTest: boolean }
  | { kind: "doubtful"; reason: "sin cuerpo" | "sin confirmación" | "estado desconocido" };

const texto = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");

/**
 * REQ-10561: confirmada (Status 0 con BookingConfirmation), rechazada (Status 1, con código) o dudosa (sin cuerpo,
 * sin confirmación o estado desconocido). Ante una dudosa el orquestador consulta `GetBookingDetails` y nunca
 * repite `MakeBooking` (REQ-10565).
 */
export function classifyMakeBooking(body: unknown): MakeBookingOutcome {
  if (!body || typeof body !== "object") return { kind: "doubtful", reason: "sin cuerpo" };
  const b = body as Record<string, unknown>;
  const rs = (b.RequestStatus && typeof b.RequestStatus === "object" ? b.RequestStatus : null) as Record<string, unknown> | null;
  const status = rs && typeof rs.Status === "number" ? rs.Status : null;
  const modoTest = b.ModoTest === true;
  if (status === 0) {
    const confirmation = texto(b.BookingConfirmation, 60);
    if (!confirmation) return { kind: "doubtful", reason: "sin confirmación" };
    return {
      kind: "confirmed",
      confirmation,
      reference: texto(b.BookingReference, 60) || null,
      total: typeof b.TotalRackAmount === "number" && Number.isFinite(b.TotalRackAmount) ? b.TotalRackAmount : null,
      currency: texto(b.Currency, 10) || null,
      modoTest,
    };
  }
  if (status === 1) {
    const err = (rs?.Error && typeof rs.Error === "object" ? rs.Error : null) as Record<string, unknown> | null;
    // Solo código y mensaje: `ErrorDetails` puede traer datos del cliente y no se guarda.
    return { kind: "rejected", code: texto(err?.ErrorCode, 40) || "SIN_CODIGO", message: texto(err?.ErrorMessage, 200), modoTest };
  }
  return { kind: "doubtful", reason: "estado desconocido" };
}

const KIND_FROM_ES: Record<string, TravellerKind> = { adulto: "adult", "niño": "child", "bebé": "infant" };

/** Inverso de `travellersNote` (REQ-10964): recupera los viajeros guardados en `TripRequest.notes`. */
// REQ-10561
export function travellersFromNote(notes: string | null | undefined): TangolTraveller[] | null {
  if (!notes) return null;
  const m = /Viajeros:\s*([\s\S]+)$/.exec(notes);
  if (!m) return null;
  const out: TangolTraveller[] = [];
  for (const parte of m[1].split(";")) {
    const p = /^\s*(.+?)\s+(\S+)\s+\((adulto|niño|bebé)(?:,\s*(\d{1,2}) años)?\)\s*$/.exec(parte);
    if (!p) return null;
    out.push({ kind: KIND_FROM_ES[p[3]], firstName: p[1], lastName: p[2], age: p[4] !== undefined ? Number(p[4]) : null });
  }
  return out.length ? out : null;
}
