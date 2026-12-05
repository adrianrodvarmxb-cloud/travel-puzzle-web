// Lista cerrada de operaciones que la pasarela puede hacer en Tangol: lectura (REQ-1551) y, desde la ola 8
// PR 4a, reservas (REQ-10558: makeBooking, cancelBooking, getBookingDetails). Cualquier otra cosa se rechaza.
// Esquema de partida: `claude/tangol-swagger-reservas-esquema-2026-11-30.md` (Proyecto), pendiente de verificar
// contra el swagger real en la primera prueba con `ModoTest` (REQ-10570).
import { createHash } from "node:crypto";

const isInt = (v, min = 0, max = Number.MAX_SAFE_INTEGER) => Number.isInteger(v) && v >= min && v <= max;
const isCode = (v) => typeof v === "string" && /^[A-Za-z0-9]{1,10}$/.test(v);
const isText = (v, max) => typeof v === "string" && v.length <= max;
const isRef = (v) => typeof v === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(v);
const isEmail = (v) => typeof v === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && v.length <= 120;
// Fecha-hora de Tangol: ISO sin zona («2027-01-15T00:00:00») o con ella.
const isDateTime = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?$/.test(v);
const bad = (reason) => ({ ok: false, reason });

/** Rechaza cualquier campo fuera de la lista (nunca se reenvía algo que no se validó). */
const extra = (obj, allowed) => Object.keys(obj ?? {}).filter((k) => !allowed.includes(k));
const extraBad = (obj, allowed) => {
  const e = extra(obj, allowed);
  return e.length ? bad(`campos de más: ${e.join(", ")}`) : null;
};

const TRAVELLER_FIELDS = ["ageBand", "firstName", "lastName", "hotel", "birthDate", "email", "phone"];
// REQ-10558: viajero de Tangol (modelo Traveller). Documentos, género y nacionalidad no se piden (G8 = B, datos mínimos).
function toTraveller(t) {
  if (!t || typeof t !== "object") return bad("viajero");
  const e = extraBad(t, TRAVELLER_FIELDS);
  if (e) return e;
  if (!isInt(t.ageBand, 0, 2) || !isText(t.firstName, 80) || !t.firstName.trim() || !isText(t.lastName, 80) || !t.lastName.trim()) return bad("viajero");
  const out = { AgeBand: t.ageBand, FirstName: t.firstName.trim(), LastName: t.lastName.trim() };
  if (t.hotel !== undefined) { if (!isText(t.hotel, 200)) return bad("hotel"); out.Hotel = t.hotel; }
  if (t.birthDate !== undefined) { if (!isDateTime(t.birthDate)) return bad("fecha de nacimiento"); out.BirthDate = t.birthDate; }
  if (t.email !== undefined) { if (!isEmail(t.email)) return bad("correo del viajero"); out.Email = t.email; }
  if (t.phone !== undefined) { if (!isText(t.phone, 40)) return bad("teléfono del viajero"); out.Phone = t.phone; }
  return { ok: true, value: out };
}

const TOUR_FIELDS = ["type", "tourId", "tourDate", "quotationDate", "tourOption", "tourOptionCode", "currency", "adults", "children", "infants", "pickUpLocation", "pickUpTime"];
/**
 * REQ-10558: servicio de la reserva (modelo TourBookingRequest). Los adultos van en `Sgl` (pregunta 8 a Hernán
 * sin respuesta escrita: Sgl/Dbl/Tpl/Cpl son plazas por habitación en paquetes; en un tour SERVICE se asume Sgl =
 * adultos; la prueba con ModoTest lo confirma y este es el único lugar que cambiaría).
 */
function toTourBooking(t, bookingReference) {
  if (!t || typeof t !== "object") return bad("tour");
  const e = extraBad(t, TOUR_FIELDS);
  if (e) return e;
  if (!isInt(t.type, 0, 4) || !isCode(t.tourId) || !isDateTime(t.tourDate) || !isInt(t.currency, 0, 3)) return bad("datos del tour");
  if (!isText(t.tourOption, 100) || !isText(t.tourOptionCode, 100)) return bad("opción del tour");
  if (!isInt(t.adults, 1, 99) || !isInt(t.children, 0, 99) || !isInt(t.infants, 0, 99)) return bad("personas del tour");
  const out = { Type: t.type, TourId: t.tourId, TourDate: t.tourDate, TourOption: t.tourOption, TourOptionCode: t.tourOptionCode, Currency: t.currency, Sgl: t.adults, Child: t.children, Inf: t.infants, ExternalReference: bookingReference };
  if (t.quotationDate !== undefined) { if (!isDateTime(t.quotationDate)) return bad("fecha de cotización"); out.QuotationDate = t.quotationDate; }
  if (t.pickUpLocation !== undefined) { if (!isText(t.pickUpLocation, 200)) return bad("lugar de recogida"); out.PickUpLocation = t.pickUpLocation; }
  if (t.pickUpTime !== undefined) { if (!isText(t.pickUpTime, 20)) return bad("hora de recogida"); out.PickUpTime = t.pickUpTime; }
  return { ok: true, value: out };
}

const BOOKING_FIELDS = ["bookingReference", "languageCode", "currency", "adults", "children", "infants", "contactEmail", "contactPhone", "comments", "travellers", "tours", "idempotencyKey"];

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
  // REQ-10558: reserva (MakeBookingRequest). `ModoTest` lo pone la pasarela, nunca el que llama.
  makeBooking(p, { bookingLive = false } = {}) {
    const e = extraBad(p, BOOKING_FIELDS);
    if (e) return e;
    if (!isRef(p.bookingReference)) return bad("referencia");
    if (!isCode(p.languageCode) || !isCode(p.currency)) return bad("idioma o moneda");
    if (!isInt(p.adults, 1, 99) || !isInt(p.children, 0, 99) || !isInt(p.infants, 0, 99)) return bad("personas");
    if (!isEmail(p.contactEmail) || !isText(p.contactPhone, 40)) return bad("contacto");
    if (p.comments !== undefined && !isText(p.comments, 1000)) return bad("comentarios");
    if (!Array.isArray(p.travellers) || p.travellers.length !== p.adults + p.children + p.infants) return bad("viajeros no cuadran con las personas");
    if (!Array.isArray(p.tours) || p.tours.length < 1 || p.tours.length > 10) return bad("tours");
    const travellers = [];
    for (const t of p.travellers) {
      const r = toTraveller(t);
      if (!r.ok) return r;
      travellers.push(r.value);
    }
    const tours = [];
    for (const t of p.tours) {
      const r = toTourBooking(t, p.bookingReference);
      if (!r.ok) return r;
      tours.push(r.value);
    }
    const body = {
      BookingReference: p.bookingReference,
      LanguageCode: p.languageCode,
      Currency: p.currency,
      Adu: p.adults,
      Child: p.children,
      Inf: p.infants,
      ContactPhone: p.contactPhone,
      ContactEmail: p.contactEmail,
      Comments: p.comments ?? "",
      listTravellers: travellers,
      listTourBookingRequest: tours,
      ModoTest: !bookingLive,
    };
    return { ok: true, method: "POST", path: "/Tour/MakeBooking", body };
  },
  // REQ-10558: cancelación (CancelBookingRequest). Aquí `LanguageCode` es entero (0–4), a diferencia de MakeBooking.
  cancelBooking(p, { bookingLive = false } = {}) {
    const e = extraBad(p, ["bookingReference", "bookingConfirmation", "languageCode", "currency", "comments"]);
    if (e) return e;
    if (!isRef(p.bookingReference) || !isRef(p.bookingConfirmation)) return bad("referencia o confirmación");
    if (!isInt(p.languageCode, 0, 4) || !isCode(p.currency)) return bad("idioma o moneda");
    if (p.comments !== undefined && !isText(p.comments, 1000)) return bad("comentarios");
    const body = { BookingReference: p.bookingReference, BookingConfirmation: p.bookingConfirmation, LanguageCode: p.languageCode, Currency: p.currency, Comments: p.comments ?? "", ModoTest: !bookingLive };
    return { ok: true, method: "POST", path: "/Tour/CancelBooking", body };
  },
  // REQ-10558: consulta de una reserva (GET con parámetros `req.*`); sirve ante una respuesta dudosa (REQ-10565).
  getBookingDetails(p) {
    const e = extraBad(p, ["bookingReference", "bookingConfirmation", "languageCode"]);
    if (e) return e;
    if (!isRef(p.bookingReference) && !isRef(p.bookingConfirmation)) return bad("referencia o confirmación");
    const query = {};
    if (p.bookingReference !== undefined) { if (!isRef(p.bookingReference)) return bad("referencia"); query["req.bookingReference"] = p.bookingReference; }
    if (p.bookingConfirmation !== undefined) { if (!isRef(p.bookingConfirmation)) return bad("confirmación"); query["req.bookingConfirmation"] = p.bookingConfirmation; }
    if (p.languageCode !== undefined) { if (!isInt(p.languageCode, 0, 4)) return bad("idioma"); query["req.languageCode"] = p.languageCode; }
    return { ok: true, method: "GET", path: "/Tour/GetBookingDetails", query };
  },
};

export const TANGOL_OPERATION_NAMES = Object.keys(OPERATIONS);
/** Operaciones que escriben en Tangol (llevan `ModoTest`). */
export const TANGOL_WRITE_OPERATIONS = ["makeBooking", "cancelBooking"];

// REQ-1551, REQ-10558
export function toTangolRequest(op, payload, options = {}) {
  const fn = Object.hasOwn(OPERATIONS, op) ? OPERATIONS[op] : null;
  if (!fn) return bad("operación no permitida");
  return fn(payload && typeof payload === "object" ? payload : {}, options);
}

// REQ-10559: comisión, neto y credenciales de Tangol nunca salen de la pasarela (ni al Worker, ni al repo, ni al cliente).
const PRIVATE_FIELDS = new Set(["TotalCommission", "TotalNettAmount", "NettRate", "Commission", "NettAmount", "PorcCommission", "UserEmail", "UserPwd"]);
export function scrubBookingResponse(body) {
  if (Array.isArray(body)) return body.map(scrubBookingResponse);
  if (!body || typeof body !== "object") return body;
  const out = {};
  for (const [k, v] of Object.entries(body)) {
    if (PRIVATE_FIELDS.has(k)) continue;
    out[k] = scrubBookingResponse(v);
  }
  return out;
}

// REQ-10558: llave del intento de reserva (24 h en `dedupe`); sin `idempotencyKey` no se deduplica.
export function tangolBookingKey(p) {
  if (!p?.idempotencyKey) return null;
  const tours = (Array.isArray(p.tours) ? p.tours : []).map((t) => [t?.tourId, t?.tourDate, t?.tourOptionCode, t?.adults, t?.children, t?.infants].join(":")).join(";");
  const raw = ["tangol", p.idempotencyKey, p.bookingReference, p.adults, p.children, p.infants, tours].join("|");
  return createHash("sha256").update(raw).digest("hex");
}
