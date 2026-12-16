/**
 * Ola 8, PR 4a · Reserva de Tangol: armar `MakeBooking` y validar las respuestas de `MakeBooking`,
 * `CancelBooking` y `GetBookingDetails`. Esquema verificado contra https://tangolapi.tangol.com/swagger/docs/v1
 * (5-12-2026) y los enumerables de Hernán (16-11-2026, plan §11). Puro: sin red, sin base.
 * Neto y comisión NUNCA salen de aquí: cada resultado se arma campo por campo (REQ-10559, REQ-1543).
 */
import { z } from "zod";

export type AgeBand = "ADU" | "CHD" | "INF";
export interface TravellerInput {
  ageBand: AgeBand;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  nationality?: string;
  docType?: string;
  docNumber?: string;
  birthDate?: string;
  hotel?: string;
  /** REQ-11161: como el ejemplo de Tangol (11-12-2026); Tangol guarda null como fecha mínima. */
  docIssuedDate?: string;
  docExpirationDate?: string;
  gender?: string;
}
export interface MakeBookingInput {
  /** Llave del intento (la pasarela deduplica 24 h). */
  idempotencyKey: string;
  /** Ref de la solicitud en Travel Puzzle. */
  bookingReference: string;
  /** Texto en MakeBooking (p. ej. «ESP»). */
  languageCode: string;
  /** Moneda de la reserva como texto (p. ej. «USD»). */
  currency: string;
  contactEmail: string;
  contactPhone?: string;
  comments?: string;
  travellers: TravellerInput[];
  tour: {
    tourId: number;
    optionCode: string;
    optionName?: string;
    /** AAAA-MM-DD */
    date: string;
    quotationDate?: string;
    /** Moneda del tour como ENTERO: ARS=0, USD=1, BRL=2, EUR=3. */
    currency: 0 | 1 | 2 | 3;
    /** TourLanguageCodes: A_CONFIRMAR=0, DEU=1, ESP=2, ENG=3, FRA=4, ITA=5, POR=6. */
    tourLanguage?: number;
    /** TourType: MULTISERVICE=0, PACKAGE=1, SERVICE=2, TICKET=3, OPTION=4. */
    type?: number;
    pickUpLocation?: string;
    pickUpTime?: string;
    /** REQ-11161: en qué campo van los adultos (Sgl o Dbl); por omisión Dbl, como hasta hoy. */
    paxIn?: "sgl" | "dbl" | "none";
    /** REQ-11161: «option» manda el código en TourOption y deja TourOptionCode vacío (como los partidos). */
    optionIn?: "code" | "option" | "none";
    /** REQ-11161: hora de salida HH:MM; si viene, TourDate lleva la hora. */
    time?: string;
    /** REQ-11161: «option» manda en TourId el código de la opción (TourType OPTION); por omisión el ID del tour. */
    idFrom?: "tour" | "option";
    /** REQ-11161: formato del ejemplo de Tangol (11-12-2026): TourDate con −03:00 y ResellerId, SupplierId, Timestamp. */
    tangolFormat?: { offset: string; resellerId: string; supplierId: string; timestamp: string; externalReference?: string };
  };
  /** Solo `false` explícito pide reserva real (y la pasarela además exige TANGOL_BOOKING_LIVE). */
  modoTest?: boolean;
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const inputSchema = z.object({
  idempotencyKey: z.string().min(1).max(100),
  bookingReference: z.string().min(1).max(40),
  languageCode: z.string().regex(/^[A-Za-z0-9]{1,10}$/),
  currency: z.string().regex(/^[A-Za-z0-9]{1,10}$/),
  contactEmail: z.string().email().max(120),
  contactPhone: z.string().max(30).optional(),
  comments: z.string().max(500).optional(),
  travellers: z.array(z.object({ ageBand: z.enum(["ADU", "CHD", "INF"]), firstName: z.string().min(1).max(60), lastName: z.string().min(1).max(60) }).passthrough()).min(1).max(30),
  tour: z.object({
    tourId: z.number().int().positive(),
    optionCode: z.string().min(1).max(30),
    date: z.string().regex(ISO_DAY),
    // REQ-11161: también fecha y hora (AAAA-MM-DDTHH:MM:SS, hora de Buenos Aires): Tangol cotiza con tarifas vigentes desde «ahora».
    quotationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}([+-]\d{2}:\d{2})?)?$/).optional(),
    currency: z.number().int().min(0).max(3),
    tourLanguage: z.number().int().min(0).max(6).optional(),
    type: z.number().int().min(0).max(4).optional(),
  }).passthrough(),
  modoTest: z.boolean().optional(),
});

/** Carga útil para la pasarela (`op: "makeBooking"`); la pasarela la pasa al formato del swagger. */
export interface MakeBookingPayload {
  idempotencyKey: string;
  bookingReference: string;
  languageCode: string;
  currency: string;
  adu: number;
  child: number;
  inf: number;
  contactEmail: string;
  contactPhone: string;
  comments: string;
  travellers: TravellerInput[];
  tours: Array<{
    type: number; tourId: string; tourDate: string; quotationDate?: string; tourOption: string; tourOptionCode: string; currency: number;
    resellerId?: string; supplierId?: string; timestamp?: string; externalReference?: string;
    sgl: number; dbl: number; tpl: number; cpl: number; child: number; inf: number; tourLanguage: number; pickUpLocation?: string; pickUpTime?: string;
  }>;
  modoTest: boolean;
}

/**
 * Adu/Child/Inf salen de la lista de viajeros; en el tour los adultos van en `Dbl` (la tarifa del sitio es «por
 * persona en doble»; `Sgl/Dbl/Tpl/Cpl` es la pregunta 8 a Hernán, sin respuesta: se revisa en ModoTest).
 */
// REQ-10561
export function makeBookingPayload(raw: MakeBookingInput): MakeBookingPayload {
  const i = inputSchema.parse(raw);
  const count = (b: AgeBand) => i.travellers.filter((t) => t.ageBand === b).length;
  const adu = count("ADU");
  if (adu === 0) throw new Error("Tangol: la reserva necesita al menos un viajero adulto");
  const child = count("CHD");
  const inf = count("INF");
  const t = raw.tour;
  const tourRow: MakeBookingPayload["tours"][number] = {
    type: t.type ?? 4,
    tourId: t.idFrom === "option" && /^\d{1,10}$/.test(t.optionCode) ? t.optionCode : String(t.tourId), // REQ-11161
    tourDate: (t.time && /^\d{2}:\d{2}$/.test(t.time) ? `${t.date}T${t.time}:00` : t.date) + (t.tangolFormat && t.time ? t.tangolFormat.offset : ""), // REQ-11161
    ...(t.quotationDate ? { quotationDate: t.quotationDate } : {}),
    tourOption: t.optionIn === "option" ? t.optionCode : t.optionIn === "none" ? "" : t.optionName ?? "", // REQ-11161
    tourOptionCode: t.optionIn === "option" || t.optionIn === "none" ? "" : t.optionCode,
    currency: t.currency,
    sgl: t.paxIn === "sgl" ? adu : 0, dbl: t.paxIn === "sgl" || t.paxIn === "none" ? 0 : adu, tpl: 0, cpl: 0, child, inf, // REQ-11161
    tourLanguage: t.tourLanguage ?? 0,
    ...(t.pickUpLocation ? { pickUpLocation: t.pickUpLocation } : {}),
    ...(t.pickUpTime ? { pickUpTime: t.pickUpTime } : {}),
    ...(t.tangolFormat ? { resellerId: t.tangolFormat.resellerId, supplierId: t.tangolFormat.supplierId, timestamp: t.tangolFormat.timestamp, ...(t.tangolFormat.externalReference ? { externalReference: t.tangolFormat.externalReference } : {}) } : {}), // REQ-11161
  };
  const travellers = raw.travellers.map((x) => {
    const out: TravellerInput = { ageBand: x.ageBand, firstName: x.firstName.trim(), lastName: x.lastName.trim() };
    for (const k of ["email", "phone", "nationality", "docType", "docNumber", "birthDate", "hotel", "docIssuedDate", "docExpirationDate", "gender"] as const) if (x[k]) out[k] = x[k]; // REQ-11161
    return out;
  });
  return {
    idempotencyKey: i.idempotencyKey,
    bookingReference: i.bookingReference,
    languageCode: i.languageCode,
    currency: i.currency,
    adu, child, inf,
    contactEmail: i.contactEmail,
    contactPhone: i.contactPhone ?? "",
    comments: i.comments ?? "",
    travellers,
    tours: [tourRow],
    modoTest: i.modoTest === false ? false : true,
  };
}

// ── Respuestas ───────────────────────────────────────────────────────────────

const statusSchema = z.object({
  Status: z.number().int(),
  Error: z.object({ ErrorCode: z.string().nullish(), ErrorMessage: z.string().nullish() }).nullish(),
}).nullish();
const str = z.string().nullish();
const num = z.number().nullish();
const day = (v: string | null | undefined) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);

/** Lo único de cada tour reservado que puede salir: nada de neto, comisión ni credenciales. */
export interface BookedTour {
  tourId: number | null;
  optionCode: string | null;
  tourName: string | null;
  optionName: string | null;
  rackRate: number | null;
  rackAmount: number | null;
  pickUpLocation: string | null;
  pickUpTime: string | null;
  tourDate: string | null;
}
const tourResponseSchema = z.object({
  TourId: num, TourOptionCode: str, TourName: str, TourOptionDescription: str, RackRate: num, RackAmount: num,
  PickUpLocation: str, PickUpTime: str, TourDate: str,
});
function bookedTours(list: unknown): BookedTour[] {
  if (!Array.isArray(list)) return [];
  const out: BookedTour[] = [];
  for (const raw of list) {
    const r = tourResponseSchema.safeParse(raw);
    if (!r.success) continue;
    const t = r.data;
    out.push({
      tourId: t.TourId ?? null, optionCode: t.TourOptionCode ?? null, tourName: t.TourName ?? null, optionName: t.TourOptionDescription ?? null,
      rackRate: t.RackRate ?? null, rackAmount: t.RackAmount ?? null, pickUpLocation: t.PickUpLocation ?? null, pickUpTime: t.PickUpTime ?? null,
      tourDate: day(t.TourDate),
    });
  }
  return out;
}

export interface BookingError { code: string | null; message: string | null }
const errorOf = (s: z.infer<typeof statusSchema>): BookingError | null =>
  s?.Error ? { code: s.Error.ErrorCode ?? null, message: s.Error.ErrorMessage ?? null } : null;

export type BookingOutcome = "confirmed" | "rejected" | "doubtful";
export interface MakeBookingResult {
  /** confirmed: Status 0 con BookingConfirmation · rejected: Status 1 · doubtful: cualquier otra cosa → GetBookingDetails antes de decidir. */
  outcome: BookingOutcome;
  bookingReference: string | null;
  bookingConfirmation: string | null;
  currency: string | null;
  totalRackAmount: number | null;
  modoTest: boolean | null;
  tours: BookedTour[];
  error: BookingError | null;
}

const makeSchema = z.object({
  RequestStatus: statusSchema, BookingReference: str, BookingConfirmation: str, Currency: str, TotalRackAmount: num, ModoTest: z.boolean().nullish(),
  listTourBookingResponse: z.unknown().optional(),
});

/** Status 0 = SUCCESS, 1 = ERROR (Hernán, 16-11-2026). Las reservas se confirman de forma inmediata. */
// REQ-10559 REQ-10561
export function parseMakeBooking(raw: unknown): MakeBookingResult {
  const r = makeSchema.safeParse(raw);
  if (!r.success) return { outcome: "doubtful", bookingReference: null, bookingConfirmation: null, currency: null, totalRackAmount: null, modoTest: null, tours: [], error: null };
  const b = r.data;
  const confirmation = b.BookingConfirmation?.trim() || null;
  const st = b.RequestStatus?.Status;
  const outcome: BookingOutcome = st === 0 && confirmation ? "confirmed" : st === 1 ? "rejected" : "doubtful";
  return {
    outcome,
    bookingReference: b.BookingReference ?? null,
    bookingConfirmation: confirmation,
    currency: b.Currency ?? null,
    totalRackAmount: b.TotalRackAmount ?? null,
    modoTest: b.ModoTest ?? null,
    tours: bookedTours(b.listTourBookingResponse),
    error: errorOf(b.RequestStatus),
  };
}

export interface CancelBookingResult {
  outcome: "canceled" | "rejected" | "doubtful";
  bookingConfirmation: string | null;
  totalCancelAmount: number | null;
  currency: string | null;
  modoTest: boolean | null;
  error: BookingError | null;
}
const cancelSchema = z.object({ RequestStatus: statusSchema, BookingConfirmation: str, TotalCancelAmount: num, Currency: str, ModoTest: z.boolean().nullish() });

// REQ-10559
export function parseCancelBooking(raw: unknown): CancelBookingResult {
  const r = cancelSchema.safeParse(raw);
  if (!r.success || !r.data.RequestStatus) return { outcome: "doubtful", bookingConfirmation: null, totalCancelAmount: null, currency: null, modoTest: null, error: null };
  const b = r.data;
  const st = b.RequestStatus?.Status;
  return {
    outcome: st === 0 ? "canceled" : st === 1 ? "rejected" : "doubtful",
    bookingConfirmation: b.BookingConfirmation ?? null,
    totalCancelAmount: b.TotalCancelAmount ?? null,
    currency: b.Currency ?? null,
    modoTest: b.ModoTest ?? null,
    error: errorOf(b.RequestStatus),
  };
}

export interface BookingDetailsResult {
  /** BookingStatus: CANCELED=0, CONFIRMED=1 (llega como texto: nombre o número). */
  status: "confirmed" | "canceled" | "unknown";
  bookingReference: string | null;
  bookingConfirmation: string | null;
  travelDate: string | null;
  total: number | null;
  currency: string | null;
  adu: number | null;
  child: number | null;
  inf: number | null;
  tours: BookedTour[];
  /** REQ-11453: el `Status` tal como llegó (para el log cuando no se reconoce). */
  statusCrudo?: string | null;
  /** REQ-11453: error que informó Tangol en `reqStatus`/`RequestStatus` (código y mensaje), si vino. */
  errorTangol?: string | null;
}

/**
 * REQ-11453 (INC-036, reincidencia): tabla de estados de `GetBookingDetails.Status`. Documentado: el swagger dice
 * `Status (string)` y los enumerables de Hernán (16-11-2026, `docs/plan-reservas-tangol-2026-11.md` §11) dicen
 * `BookingStatus` CANCELED=0, CONFIRMED=1. «CANCELLED» es la misma palabra con doble L (se tolera la ortografía).
 * Nada más está documentado: si el diagnóstico (REQ-11452, workflow «Prueba real de reserva en Tangol» con
 * `accion: consultar`) muestra otro valor real para una reserva cancelada, se agrega AQUÍ con la evidencia.
 */
export const TANGOL_ESTADOS_RESERVA: { canceled: readonly string[]; confirmed: readonly string[] } = {
  canceled: ["CANCELED", "CANCELLED", "0"],
  confirmed: ["CONFIRMED", "1"],
};

/** REQ-11453: traduce el `Status` de Tangol con la tabla; sin acentos, mayúsculas ni espacios de más. */
// REQ-11453
export function estadoReservaTangol(valor: unknown): BookingDetailsResult["status"] {
  if (typeof valor !== "string" && typeof valor !== "number") return "unknown";
  const s = String(valor).normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toUpperCase();
  if (!s) return "unknown";
  if (TANGOL_ESTADOS_RESERVA.canceled.includes(s)) return "canceled";
  if (TANGOL_ESTADOS_RESERVA.confirmed.includes(s)) return "confirmed";
  return "unknown";
}

/** REQ-11453: código y mensaje de error de `reqStatus` (GetBookingDetails) o `RequestStatus`. */
function errorDeTangol(o: Record<string, unknown>): string | null {
  const st = (o.reqStatus ?? o.RequestStatus) as Record<string, unknown> | null | undefined;
  if (!st || typeof st !== "object") return null;
  const e = (st.InfoError ?? st.Error) as Record<string, unknown> | null | undefined;
  if (!e || typeof e !== "object") return null;
  const t = [e.ErrorCode, e.ErrorMessage].filter((x) => typeof x === "string" && x.trim()).join(" ").replace(/[^\s@]+@[^\s@]+/g, "[correo]").slice(0, 160);
  return t || null;
}
const detailsSchema = z.object({
  Status: z.union([z.string(), z.number()]).nullish(), BookingReference: str, BookingConfirmation: str, TravelDate: str, Total: num, Currency: str,
  Adu: num, Child: num, Inf: num, ListTourBooking: z.unknown().optional(),
});

// REQ-10559
export function parseBookingDetails(raw: unknown): BookingDetailsResult {
  // REQ-11453: una lista de UNA reserva se lee como esa reserva; varias son ambiguas (unknown).
  const obj = Array.isArray(raw) ? (raw.length === 1 ? raw[0] : null) : raw;
  const o = obj && typeof obj === "object" ? (obj as Record<string, unknown>) : null;
  const crudo = o && (typeof o.Status === "string" || typeof o.Status === "number") ? String(o.Status) : null;
  const errorTangol = o ? errorDeTangol(o) : null;
  const empty: BookingDetailsResult = { status: "unknown", bookingReference: null, bookingConfirmation: null, travelDate: null, total: null, currency: null, adu: null, child: null, inf: null, tours: [], statusCrudo: crudo, errorTangol };
  const r = detailsSchema.safeParse(obj);
  if (!r.success) {
    // REQ-11453: un campo que no valida (p. ej. Total como texto) ya no tapa el estado: se lee Status y la confirmación.
    if (!o) return empty;
    return { ...empty, status: estadoReservaTangol(o.Status), bookingReference: typeof o.BookingReference === "string" ? o.BookingReference : null, bookingConfirmation: typeof o.BookingConfirmation === "string" ? o.BookingConfirmation : null, travelDate: day(typeof o.TravelDate === "string" ? o.TravelDate : null) };
  }
  const b = r.data;
  const status = estadoReservaTangol(b.Status); // REQ-11453: tabla documentada
  return {
    statusCrudo: crudo,
    errorTangol,
    status,
    bookingReference: b.BookingReference ?? null,
    bookingConfirmation: b.BookingConfirmation ?? null,
    travelDate: day(b.TravelDate),
    total: b.Total ?? null,
    currency: b.Currency ?? null,
    adu: b.Adu ?? null,
    child: b.Child ?? null,
    inf: b.Inf ?? null,
    tours: bookedTours(b.ListTourBooking),
  };
}
