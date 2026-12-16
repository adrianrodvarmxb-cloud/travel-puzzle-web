/**
 * REQ-11316 · Prueba REAL única de reserva en Tangol (no ModoTest): una reserva de un adulto del equipo en el tour más barato,
 * con fecha lejana, que se cancela en la misma corrida dentro de la ventana sin cargo. Sin red: el script la ejecuta.
 * Reglas: solo con TANGOL_BOOKING_LIVE en la pasarela (REQ-11315) y con confirmación explícita en el workflow.
 */
import type { MakeBookingInput, MakeBookingResult, CancelBookingResult, BookingDetailsResult } from "./booking";

export interface ParametrosPruebaReal {
  tourId: number; optionCode: string; optionName?: string; date: string; ref: string; now: Date;
  /** REQ-11316: «sitio» = viajero como lo manda el sitio (nombre y hotel); «tangol» = como el ejemplo de Hernán (11-12-2026): nacimiento, documento con emisión y vencimiento, correo y teléfono. */
  viajero?: "sitio" | "tangol";
  /** REQ-11316: LanguageCode de la reserva; el ejemplo de Hernán usó «ENG». */
  idioma?: "ESP" | "ENG";
}

// REQ-11316: la entrada mínima que el sitio también mandaría (REQ-11300 le aplica el formato Tangol después), pero REAL.
export function entradaPruebaReal(p: ParametrosPruebaReal): MakeBookingInput {
  return {
    idempotencyKey: `tangol-prueba-real-${p.ref}`,
    bookingReference: p.ref,
    languageCode: p.idioma ?? "ESP",
    currency: "USD",
    contactEmail: "reservas@travelpuzzle.com.mx",
    contactPhone: "+525500000000",
    comments: p.viajero === "tangol" ? "." : "Prueba de integración de Travel Puzzle: se cancela en la misma corrida.",
    travellers: [
      p.viajero === "tangol"
        // Exacto al ejemplo de Hernán (11-12-2026): fechas puestas; DocType, DocNumber, Gender y Nationality VACÍOS (con «0», «TP000001», «M», «MX» Tangol respondió «No se puede encontrar el valor solicitado», corrida 48935213250).
        ? { ageBand: "ADU", firstName: "Prueba", lastName: "TravelPuzzle", hotel: "TravelerHotel", birthDate: "1990-01-01T00:00:00", docIssuedDate: "2020-01-01T00:00:00", docExpirationDate: "2030-01-01T00:00:00", email: "reservas@travelpuzzle.com.mx", phone: "+525500000000" }
        : { ageBand: "ADU", firstName: "Prueba", lastName: "TravelPuzzle", hotel: "TravelerHotel" },
    ],
    tour: { tourId: p.tourId, optionCode: p.optionCode, ...(p.optionName ? { optionName: p.optionName } : {}), date: p.date, currency: 1, tourLanguage: 2 },
    modoTest: false,
  };
}

export type VeredictoPruebaReal =
  | { codigo: 0; texto: string }
  | { codigo: 1; texto: string }
  | { codigo: 2; texto: string };

/**
 * REQ-11316: 0 = reservó en real y canceló; 1 = no reservó (nada que cancelar) o reservó en ModoTest (la pasarela no está en vivo);
 * 2 = RESERVÓ EN REAL Y NO SE PUDO CANCELAR: hay que cancelar a mano con Tangol antes de la fecha.
 */
export function veredictoPruebaReal(make: MakeBookingResult, cancel: CancelBookingResult | null): VeredictoPruebaReal {
  if (make.outcome !== "confirmed") return { codigo: 1, texto: `No reservó (${make.outcome}${make.error ? `: ${make.error.code ?? ""} ${make.error.message ?? ""}` : ""}). Nada que cancelar.` };
  if (make.modoTest !== false) return { codigo: 1, texto: `Tangol respondió en ModoTest (${make.bookingConfirmation}): la pasarela NO está en vivo; no fue una reserva real.` };
  if (cancel && cancel.outcome === "canceled") return { codigo: 0, texto: `Reserva REAL ${make.bookingConfirmation} confirmada y cancelada (monto de cancelación ${cancel.totalCancelAmount ?? "?"} ${cancel.currency ?? ""}).` };
  return { codigo: 2, texto: `Reserva REAL ${make.bookingConfirmation} confirmada y NO cancelada${cancel?.error ? ` (${cancel.error.code ?? ""} ${cancel.error.message ?? ""})` : ""}: cancelar a mano con Tangol antes de la fecha.` };
}

/**
 * REQ-11337: una consulta previa (GetBookingDetails) como resultado de MakeBooking, para cancelar una reserva que ya
 * existe. Con `confirmacion` (OX…) dada a mano, la reserva se toma por confirmada aunque Tangol no encuentre nuestra
 * referencia (responde «unknown» a las reservas reales consultadas por ExternalReference); si Tangol dice que ya está
 * cancelada, no se vuelve a cancelar.
 */
// REQ-11337
export function reservaDesdeConsulta(referencia: string, d: BookingDetailsResult | null, confirmacion: string | null): MakeBookingResult {
  const confirmada = (d?.status === "confirmed" && !!d.bookingConfirmation) || (!!confirmacion && d?.status !== "canceled");
  return {
    outcome: confirmada ? "confirmed" : d?.status === "canceled" ? "rejected" : "doubtful",
    bookingReference: referencia,
    bookingConfirmation: d?.bookingConfirmation ?? confirmacion,
    currency: d?.currency ?? null,
    totalRackAmount: d?.total ?? null,
    modoTest: confirmada ? false : null,
    tours: [],
    error: confirmada ? null : { code: null, message: d ? `estado ${d.status}` : "sin respuesta de GetBookingDetails" },
  };
}

/** Folio del sitio (SOL-…, TP-…) y número de Tangol (OX…): solo mayúsculas, números y guiones (lo mismo que valida el workflow). */
const FOLIO = /^[A-Z0-9-]{4,40}$/;
const CONF = /^[A-Z0-9]{3,20}$/;

/**
 * REQ-11417 (INC-036): cuando la prueba real cancela en Tangol una reserva que también vive en la base del sitio
 * (OctoBooking provider='tangol'), la fila tiene que quedar CANCELLED, igual que la cancelación del sitio (REQ-11343);
 * si no, los recordatorios y la vigilancia la siguen tratando como viva. Solo cambia el estado de la reserva: no toca la
 * solicitud (TripRequest) ni el dinero. Devuelve null si los valores no tienen el formato esperado (nunca arma SQL con
 * comillas del input). Lo ejecuta el workflow con `wrangler d1 execute --remote`, el mismo patrón que tangol-sync.
 */
// REQ-11417
export function sqlMarcarCanceladaPruebaReal(p: { referencia: string; confirmacion: string | null }): { update: string; verificar: string } | null {
  if (!FOLIO.test(p.referencia) || (p.confirmacion !== null && !CONF.test(p.confirmacion))) return null;
  const cual = `("requestId" IN (SELECT "id" FROM "TripRequest" WHERE "ref" = '${p.referencia}')${p.confirmacion ? ` OR "supplierReference" = '${p.confirmacion}'` : ""})`;
  return {
    update: `UPDATE "OctoBooking" SET "status" = 'CANCELLED', "updatedAt" = CURRENT_TIMESTAMP WHERE "provider" = 'tangol' AND "status" IN ('CONFIRMED', 'CANCELLING') AND ${cual};`,
    verificar: `SELECT "uuid", "status", "supplierReference" FROM "OctoBooking" WHERE "provider" = 'tangol' AND ${cual};`,
  };
}

/** REQ-11417: se marca la base solo si Tangol aceptó la cancelación o ya la tenía cancelada. */
// REQ-11417
export function debeMarcarCancelada(cancel: Pick<CancelBookingResult, "outcome"> | null, estadoConsultado: BookingDetailsResult["status"] | null): boolean {
  return cancel?.outcome === "canceled" || estadoConsultado === "canceled";
}
