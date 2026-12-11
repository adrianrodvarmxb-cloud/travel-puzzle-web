// REQ-10558 / REQ-10559 (ola 8, PR 4a): reservas de Tangol en la pasarela.
// Esquema verificado contra https://tangolapi.tangol.com/swagger/docs/v1 (5-12-2026).
// Lista cerrada de campos: lo que no está aquí se rechaza ("campos de más"). Sin red: solo arma y limpia.
import { createHash } from "node:crypto";

const bad = (reason) => ({ ok: false, reason });
const isInt = (v, min = 0, max = 99) => Number.isInteger(v) && v >= min && v <= max;
const isCode = (v) => typeof v === "string" && /^[A-Za-z0-9]{1,10}$/.test(v);
const isText = (v, max = 200) => v === undefined || v === null || (typeof v === "string" && v.length <= max);
const isReq = (v, max = 60) => typeof v === "string" && v.trim().length > 0 && v.length <= max;
// REQ-11235: también segundos con fracción y zona horaria (como el ejemplo de MakeBooking de Tangol del 11-12-2026).
const isDate = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,7})?)?(Z|[+-]\d{2}:\d{2})?)?$/.test(v);
const optDate = (v) => v === undefined || v === null || isDate(v);
const isEmail = (v) => typeof v === "string" && v.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const txt = (v) => (typeof v === "string" ? v : "");

function extras(obj, allowed) {
  const extra = Object.keys(obj).filter((k) => !allowed.includes(k));
  return extra.length ? bad(`campos de más: ${extra.join(", ")}`) : null;
}

const TRAVELLER_KEYS = ["ageBand", "birthDate", "docExpirationDate", "docIssuedDate", "docNumber", "docType", "email", "firstName", "gender", "hotel", "lastName", "nationality", "phone"];
function traveller(t) {
  if (!t || typeof t !== "object") return bad("viajero");
  const e = extras(t, TRAVELLER_KEYS);
  if (e) return e;
  if (!["ADU", "CHD", "INF"].includes(t.ageBand) || !isReq(t.firstName) || !isReq(t.lastName)) return bad("viajero");
  for (const k of ["docNumber", "docType", "gender", "nationality", "phone", "hotel"]) if (!isText(t[k], 120)) return bad("viajero");
  if ((t.email !== undefined && t.email !== null && !isEmail(t.email)) || !optDate(t.birthDate) || !optDate(t.docExpirationDate) || !optDate(t.docIssuedDate)) return bad("viajero");
  return {
    ok: true,
    value: {
      AgeBand: t.ageBand, BirthDate: t.birthDate ?? null, DocExpirationDate: t.docExpirationDate ?? null, DocIssuedDate: t.docIssuedDate ?? null,
      DocNumber: txt(t.docNumber), DocType: txt(t.docType), Email: txt(t.email), FirstName: t.firstName, Gender: txt(t.gender),
      Hotel: txt(t.hotel), LastName: t.lastName, Nationality: txt(t.nationality), Phone: txt(t.phone),
    },
  };
}

// REQ-11235: ResellerId, SupplierId y Timestamp del ejemplo de Tangol (11-12-2026).
const TOUR_KEYS = ["type", "tourId", "tourDate", "quotationDate", "tourOption", "tourOptionCode", "currency", "sgl", "dbl", "tpl", "cpl", "child", "inf", "tourLanguage", "pickUpLocation", "pickUpTime", "externalReference", "resellerId", "supplierId", "timestamp"];
// REQ-11292: «CUENTA» = el ResellerId de la cuenta (código de cliente de Tangol), que solo conoce la pasarela.
export const RESELLER_CUENTA = "CUENTA";
function tourRequest(t, ctx = {}) {
  if (!t || typeof t !== "object") return bad("tour");
  const e = extras(t, TOUR_KEYS);
  if (e) return e;
  if (!isInt(t.type, 0, 4) || typeof t.tourId !== "string" || !/^\d{1,10}$/.test(t.tourId) || !isDate(t.tourDate) || !optDate(t.quotationDate)) return bad("tour");
  // Currency por tour es ENTERO 0–3 (ARS, USD, BRL, EUR); TourLanguage 0–6 (swagger).
  if (!isInt(t.currency, 0, 3) || !isInt(t.tourLanguage ?? 0, 0, 6)) return bad("tour");
  for (const k of ["sgl", "dbl", "tpl", "cpl", "child", "inf"]) if (!isInt(t[k] ?? 0)) return bad("tour");
  if (!isText(t.tourOption, 200) || !isText(t.tourOptionCode, 30) || !isText(t.pickUpLocation, 200) || !isText(t.pickUpTime, 10) || !isText(t.externalReference, 60) || !isText(t.resellerId, 30) || !isText(t.supplierId, 30) || !optDate(t.timestamp)) return bad("tour");
  let resellerId = t.resellerId;
  if (resellerId === RESELLER_CUENTA) {
    if (typeof ctx.resellerId !== "string" || !ctx.resellerId) return bad("ResellerId de la cuenta sin configurar");
    resellerId = ctx.resellerId;
  }
  return {
    ok: true,
    value: {
      Type: t.type, TourId: t.tourId, TourDate: t.tourDate, QuotationDate: t.quotationDate ?? null, TourOption: txt(t.tourOption), TourOptionCode: txt(t.tourOptionCode),
      Currency: t.currency, Sgl: t.sgl ?? 0, Dbl: t.dbl ?? 0, Tpl: t.tpl ?? 0, Cpl: t.cpl ?? 0, Child: t.child ?? 0, Inf: t.inf ?? 0,
      // Sin descuentos: el sitio nunca decide uno (regla del PO).
      PorcDiscount: 0, TourLanguage: t.tourLanguage ?? 0, PickUpLocation: txt(t.pickUpLocation), PickUpTime: txt(t.pickUpTime), ExternalReference: txt(t.externalReference),
      // REQ-11235: solo si el sitio los manda; sin ellos la carga queda igual que antes.
      ...(resellerId !== undefined ? { ResellerId: txt(resellerId) } : {}), ...(t.supplierId !== undefined ? { SupplierId: txt(t.supplierId) } : {}), ...(t.timestamp ? { Timestamp: t.timestamp } : {}),
    },
  };
}

function tours(list, { min = 1, ctx = {} } = {}) {
  if (!Array.isArray(list) || list.length < min || list.length > 5) return bad("tours");
  const out = [];
  for (const t of list) {
    const r = tourRequest(t, ctx);
    if (!r.ok) return r;
    out.push(r.value);
  }
  return { ok: true, value: out };
}

// Real solo si la pasarela tiene TANGOL_BOOKING_LIVE y el sitio manda modoTest:false explícito.
const modoTest = (p, live) => !(live === true && p.modoTest === false);

const MAKE_KEYS = ["idempotencyKey", "bookingReference", "languageCode", "currency", "adu", "child", "inf", "contactPhone", "contactEmail", "comments", "travellers", "tours", "modoTest"];

// REQ-10558
export function makeBookingRequest(p, { live = false, resellerId } = {}) {
  const e = extras(p, MAKE_KEYS);
  if (e) return e;
  if (!isReq(p.idempotencyKey, 100) || !isReq(p.bookingReference, 40) || !isCode(p.languageCode) || !isCode(p.currency)) return bad("datos de la reserva");
  if (!isInt(p.adu, 1) || !isInt(p.child ?? 0) || !isInt(p.inf ?? 0) || !isEmail(p.contactEmail) || !isText(p.contactPhone, 30) || !isText(p.comments, 500)) return bad("datos de la reserva");
  if (p.modoTest !== undefined && typeof p.modoTest !== "boolean") return bad("modoTest");
  if (!Array.isArray(p.travellers) || p.travellers.length === 0 || p.travellers.length > 30) return bad("viajeros");
  const travellers = [];
  for (const t of p.travellers) {
    const r = traveller(t);
    if (!r.ok) return r;
    travellers.push(r.value);
  }
  const ts = tours(p.tours, { ctx: { resellerId } }); // REQ-11292
  if (!ts.ok) return ts;
  return {
    ok: true,
    method: "POST",
    path: "/Tour/MakeBooking",
    body: {
      BookingReference: p.bookingReference, LanguageCode: p.languageCode, Currency: p.currency,
      Adu: p.adu, Child: p.child ?? 0, Inf: p.inf ?? 0, ContactPhone: txt(p.contactPhone), ContactEmail: p.contactEmail, Comments: txt(p.comments),
      listTravellers: travellers, listTourBookingRequest: ts.value, ModoTest: modoTest(p, live),
    },
  };
}

const CANCEL_KEYS = ["bookingReference", "bookingConfirmation", "languageCode", "currency", "comments", "tours", "modoTest"];

// REQ-10558: en CancelBooking LanguageCode es ENTERO 0–4 (en MakeBooking es texto).
export function cancelBookingRequest(p, { live = false, resellerId } = {}) {
  const e = extras(p, CANCEL_KEYS);
  if (e) return e;
  if (!isReq(p.bookingReference, 40) || !isReq(p.bookingConfirmation, 60) || !isInt(p.languageCode, 0, 4) || !isCode(p.currency) || !isText(p.comments, 500)) return bad("datos de la cancelación");
  if (p.modoTest !== undefined && typeof p.modoTest !== "boolean") return bad("modoTest");
  const body = { BookingReference: p.bookingReference, BookingConfirmation: p.bookingConfirmation, LanguageCode: p.languageCode, Currency: p.currency, Comments: txt(p.comments) };
  if (p.tours !== undefined) {
    const ts = tours(p.tours, { ctx: { resellerId } }); // REQ-11292
    if (!ts.ok) return ts;
    body.listTourBookingRequest = ts.value;
  }
  body.ModoTest = modoTest(p, live);
  return { ok: true, method: "POST", path: "/Tour/CancelBooking", body };
}

const DETAILS_KEYS = ["bookingReference", "bookingConfirmation", "externalReference", "languageCode"];

// REQ-10558: GET con `req.*`; nunca se mandan apiKey, userEmail ni userPwd.
export function bookingDetailsRequest(p) {
  const e = extras(p, DETAILS_KEYS);
  if (e) return e;
  if (!isInt(p.languageCode ?? 0, 0, 4)) return bad("idioma");
  if (!isReq(p.bookingReference, 40) && !isReq(p.bookingConfirmation, 60)) return bad("referencia");
  const query = { "req.languageCode": p.languageCode ?? 0 };
  if (p.bookingReference) query["req.bookingReference"] = p.bookingReference;
  if (p.bookingConfirmation) query["req.bookingConfirmation"] = p.bookingConfirmation;
  if (p.externalReference) query["req.externalReference"] = p.externalReference;
  return { ok: true, method: "GET", path: "/Tour/GetBookingDetails", query };
}

// REQ-10559: neto, comisión y credenciales nunca salen de la pasarela (ni al sitio ni al registro).
const SECRET_KEYS = new Set(["TotalCommission", "TotalNettAmount", "Commission", "NettRate", "NettAmount", "PorcCommission", "UserEmail", "UserPwd", "ApiKey", "ResellerId"]); // REQ-11292: ResellerId = código de cliente
export function sanitizeBookingResponse(v) {
  if (Array.isArray(v)) return v.map(sanitizeBookingResponse);
  if (!v || typeof v !== "object") return v;
  const out = {};
  for (const [k, val] of Object.entries(v)) if (!SECRET_KEYS.has(k)) out[k] = sanitizeBookingResponse(val);
  return out;
}

// REQ-10558: misma reserva 24 h = una sola llamada a Tangol (sin token de intento, no se deduplica).
export function tangolBookingKey(p) {
  if (!p?.idempotencyKey) return null;
  const toursKey = Array.isArray(p.tours) ? p.tours.map((t) => [t?.tourId, t?.tourOptionCode, t?.tourDate].join("/")).join(",") : "";
  const raw = ["tangol", p.idempotencyKey, p.bookingReference, String(p.contactEmail ?? "").trim().toLowerCase(), toursKey].join("|");
  return createHash("sha256").update(raw).digest("hex");
}
