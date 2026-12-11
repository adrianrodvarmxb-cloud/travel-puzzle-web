// Lista cerrada de operaciones que la pasarela puede hacer en Tangol (REQ-1551).
// REQ-10558 (ola 8, PR 4a): se suman reservar, cancelar y consultar una reserva. Cualquier otra cosa se rechaza.
import { makeBookingRequest, cancelBookingRequest, bookingDetailsRequest } from "./tangol-booking.js";

const isInt = (v, min = 0, max = Number.MAX_SAFE_INTEGER) => Number.isInteger(v) && v >= min && v <= max;
const isCode = (v) => typeof v === "string" && /^[A-Za-z0-9]{1,10}$/.test(v);
const bad = (reason) => ({ ok: false, reason });

const OPERATIONS = {
  getCountries() {
    return { ok: true, method: "GET", path: "/Tour/GetTourCountries" };
  },
  getDestinations(p) {
    return typeof p.countryCode === "string" && /^[A-Za-z]{2,3}$/.test(p.countryCode)
      ? { ok: true, method: "GET", path: "/Tour/GetTourDestinations", query: { "params.countryCode": p.countryCode } }
      : bad("countryCode");
  },
  getTourList(p) {
    if (!isInt(p.destinationId, 1) || !isInt(p.languageCode, 0, 4) || !isInt(p.currency, 0, 3)) return bad("datos de la lista");
    const query = { "params.destinationId": p.destinationId, "params.languageCode": p.languageCode, "params.currency": p.currency };
    if (p.includeDetails === true) query["params.includeDetails"] = "true";
    return { ok: true, method: "GET", path: "/Tour/GetTourListByDestination", query };
  },
  getTourDetailsList(p) {
    const ids = p.tourIds;
    if (!Array.isArray(ids) || ids.length === 0 || ids.length > 50 || !ids.every((v) => isInt(v, 1))) return bad("tourIds");
    if (!isCode(p.languageCode) || !isCode(p.currency)) return bad("idioma o moneda");
    return { ok: true, method: "POST", path: "/Tour/GetTourDetailsList", body: { TourIdList: ids, LanguageCode: p.languageCode, Currency: p.currency } };
  },
  getTourRates(p) {
    if (!isInt(p.tourId, 1) || !isCode(p.languageCode) || !isCode(p.currency)) return bad("datos de tarifas");
    return { ok: true, method: "POST", path: "/Tour/GetTourRates", body: { TourId: p.tourId, LanguageCode: p.languageCode, Currency: p.currency } };
  },
  // REQ-11172: entradas a partidos (solo lectura). Swagger: POST /Tour/GetAvailableGamesAndTickets { LanguageCode, Currency }.
  getAvailableGamesAndTickets(p) {
    if (!isCode(p.languageCode) || !isCode(p.currency)) return bad("idioma o moneda");
    return { ok: true, method: "POST", path: "/Tour/GetAvailableGamesAndTickets", body: { LanguageCode: p.languageCode, Currency: p.currency } };
  },
  // REQ-11172: estadios (la ciudad del partido llega como código, p. ej. «BUE»; el estadio trae su destino y localidad).
  getEstadios() {
    return { ok: true, method: "GET", path: "/Tour/GetEstadios" };
  },
  // REQ-11172: entradas de UN partido (GetAvailableGamesAndTickets solo trae las de algunos; 10-12-2026: 1 de 44).
  getWebPartidosDispo(p) {
    if (!isInt(p.partidoId, 1) || !isCode(p.languageCode) || !isCode(p.currency)) return bad("datos del partido");
    return { ok: true, method: "POST", path: "/Tour/GetWebPartidosDispo", body: { PartidoId: p.partidoId, LanguageCode: p.languageCode, Currency: p.currency } };
  },
  // REQ-10558
  makeBooking: (p, opts) => makeBookingRequest(p, opts),
  cancelBooking: (p, opts) => cancelBookingRequest(p, opts),
  getBookingDetails: (p) => bookingDetailsRequest(p),
};

/** REQ-10558: operaciones que tocan reservas (se deduplican o limpian distinto que las lecturas). */
export const TANGOL_BOOKING_OPS = ["makeBooking", "cancelBooking", "getBookingDetails"];

export const TANGOL_OPERATION_NAMES = Object.keys(OPERATIONS);

// REQ-1551, REQ-10558: `live` = TANGOL_BOOKING_LIVE de la pasarela; sin ella toda reserva va con ModoTest.
// REQ-11292: `resellerId` = código de cliente de Tangol (variable de la pasarela).
export function toTangolRequest(op, payload, { live = false, resellerId } = {}) {
  const fn = Object.hasOwn(OPERATIONS, op) ? OPERATIONS[op] : null;
  if (!fn) return bad("operación no permitida");
  return fn(payload && typeof payload === "object" && !Array.isArray(payload) ? payload : {}, { live, resellerId });
}
