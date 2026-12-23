// Lista cerrada de operaciones que la pasarela puede hacer en Freetour.
// Valida y arma la petición exacta; cualquier otra cosa se rechaza.

const isInt = (v, min = 0) => Number.isInteger(v) && v >= min;
const isStr = (v, max = 200) => typeof v === "string" && v.trim().length > 0 && v.length <= max;
const isEmail = (v) => isStr(v, 254) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const isHttpsUrl = (v) => {
  try { return isStr(v, 2000) && new URL(v).protocol === "https:"; } catch { return false; }
};
const isIdemKey = (v) => typeof v === "string" && /^[A-Za-z0-9_-]{16,64}$/.test(v);
const seg = (v) => encodeURIComponent(String(v));
const bad = (reason) => ({ ok: false, reason });
// REQ-807, REQ-12273: sin enlaces (FREETOUR, A5). Copia de src/booking/lib/provider-message.ts: la pasarela se publica sola.
const ENLACE = [/\b(?:https?|ftp|mailto|whatsapp|tg):/i, /\bwww\./i, /\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|info|biz|io|co|me|mx|es|ly|gl|app|dev|link|site|online|tours?|travel|ru|de|fr|it|uk|us|eu|be|to)\b/i];
const hasLink = (text) => ENLACE.some((re) => re.test(text));

const bookingRef = (p) => isStr(p.refNumber, 64) && isInt(p.eventId, 1) && isInt(p.adults, 1) && isInt(p.children, 0);
const pickRef = (p) => ({ refNumber: p.refNumber, eventId: p.eventId, adults: p.adults, children: p.children });

const OPERATIONS = {
  createBooking(p) {
    const c = p.customer ?? {};
    if (!isInt(p.eventId, 1) || !isInt(p.adults, 1) || !isInt(p.children, 0)) return bad("datos de la reserva");
    if (typeof p.price !== "number" || p.price < 0) return bad("precio");
    // Token del intento (lo usa la pasarela para no duplicar; no se manda a Freetour).
    if (p.idempotencyKey !== undefined && !isIdemKey(p.idempotencyKey)) return bad("token del intento");
    if (!isEmail(c.email) || !isStr(c.firstName, 100) || !isStr(c.lastName, 100)) return bad("cliente");
    if (c.phone !== undefined && !/^\+\d{6,16}$/.test(c.phone)) return bad("teléfono");
    const customer = { email: c.email, firstName: c.firstName, lastName: c.lastName, ...(c.phone && { phone: c.phone }) };
    return { ok: true, method: "POST", path: "/booking", body: { eventId: p.eventId, adults: p.adults, children: p.children, price: p.price, customer } };
  },
  getBooking(p) {
    return isStr(p.refNumber, 64) ? { ok: true, method: "GET", path: `/booking/${seg(p.refNumber)}` } : bad("refNumber");
  },
  cancelBooking(p) {
    return bookingRef(p) ? { ok: true, method: "POST", path: "/booking/cancel", body: pickRef(p) } : bad("datos de cancelación");
  },
  editBooking(p) {
    return bookingRef(p) ? { ok: true, method: "POST", path: "/booking/edit", body: pickRef(p) } : bad("datos del cambio");
  },
  getEventForEdit(p) {
    return isInt(p.eventId, 1) && isStr(p.refNumber, 64)
      ? { ok: true, method: "GET", path: `/event/${p.eventId}/${seg(p.refNumber)}` }
      : bad("evento");
  },
  // REQ-12273: conversación de la reserva con el operador (solo existe en la API v.2.2).
  getMessages(p) {
    return isStr(p.refNumber, 64) ? { ok: true, method: "GET", path: `/booking/${seg(p.refNumber)}/messages` } : bad("refNumber");
  },
  sendMessage(p) {
    return isStr(p.refNumber, 64) && isStr(p.message, 5000) && !hasLink(p.message)
      ? { ok: true, method: "POST", path: "/booking/messages", body: { refNumber: p.refNumber, message: p.message } }
      : bad("mensaje");
  },
  createPayment(p) {
    if (!isStr(p.refNumber, 64) || !isHttpsUrl(p.successUrl) || !isHttpsUrl(p.cancelUrl)) return bad("datos del pago");
    return { ok: true, method: "POST", path: "/payment", body: { refNumber: p.refNumber, successUrl: p.successUrl, cancelUrl: p.cancelUrl } };
  },
  getPaymentStatus(p) {
    return isStr(p.checkoutSessionId, 200) ? { ok: true, method: "GET", path: `/payment/${seg(p.checkoutSessionId)}` } : bad("checkoutSessionId");
  },
};

export const OPERATION_NAMES = Object.keys(OPERATIONS);

export function toFreetourRequest(op, payload) {
  const fn = Object.hasOwn(OPERATIONS, op) ? OPERATIONS[op] : null;
  if (!fn) return bad("operación no permitida");
  return fn(payload && typeof payload === "object" ? payload : {});
}
