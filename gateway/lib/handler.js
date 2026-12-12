// Atiende una petición ya leída. Sin red ni servidor: todo llega por parámetros.
import { verify } from "./signature.js";
import { toFreetourRequest } from "./operations.js";
import { bookingKey } from "./dedupe.js";
import { toTangolRequest } from "./tangol-operations.js";
import { sanitizeBookingResponse, tangolBookingKey } from "./tangol-booking.js";

// El mensaje de Freetour ayuda a diagnosticar; se le quitan correos y teléfonos.
const scrub = (m) =>
  typeof m === "string"
    ? m.replace(/[^\s@]+@[^\s@]+/g, "[correo]").replace(/\+?\d[\d\s-]{6,}\d/g, "[número]").slice(0, 200)
    : null;

export async function handleRequest({ method, path, headers, body }, { secret, now, freetour, tangol, log, dedupe, tangolBookingLive = false, tangolResellerId, version }) {
  if (method === "GET" && path === "/health") return { status: 200, json: { ok: true, ...(version ? { version } : {}), ...(tangolBookingLive ? { tangolBookingLive: true } : {}) } }; // REQ-11131: versión publicada · REQ-11315: si Tangol reserva en real
  if (method !== "POST" || (path !== "/freetour" && path !== "/tangol")) return { status: 404, json: { error: "not found" } };

  const check = verify(secret, {
    timestamp: headers["x-tp-timestamp"],
    signature: headers["x-tp-signature"],
    body,
    now: now(),
  });
  if (!check.ok) {
    log("rechazada", { motivo: check.reason });
    return { status: 401, json: { error: "unauthorized" } };
  }

  let msg;
  try { msg = JSON.parse(body); } catch { return { status: 400, json: { error: "json inválido" } }; }

  if (path === "/tangol") return handleTangol(msg, { tangol, log, dedupe, live: tangolBookingLive === true, resellerId: tangolResellerId });

  const req = toFreetourRequest(msg?.op, msg?.payload);
  if (!req.ok) return { status: 400, json: { error: req.reason } };

  try {
    const key = msg.op === "createBooking" ? bookingKey(msg.payload) : null;
    const { res, replayed } = await dedupe.run(key, () => freetour.call(req.method, req.path, req.body));
    // Solo datos operativos en el registro (nunca nombre, correo o teléfono).
    if (replayed) log("repetida", { op: msg.op, http: res.status });
    else log("freetour", { op: msg.op, http: res.status, errorCode: res.json?.data?.errorCode ?? null, errorMessage: scrub(res.json?.data?.errorMessage) });
    return { status: res.status, json: res.json };
  } catch (error) {
    log("error", { op: msg.op, error: error.message });
    return { status: 502, json: { error: "Freetour no disponible" } };
  }
}

// REQ-1551: lectura del catálogo de Tangol por la IP registrada. Sin datos de clientes en el registro.
// REQ-10558/10559: reservas con ModoTest salvo TANGOL_BOOKING_LIVE, deduplicadas 24 h y sin neto ni comisión.
async function handleTangol(msg, { tangol, log, dedupe, live, resellerId }) {
  const req = toTangolRequest(msg?.op, msg?.payload, { live, resellerId }); // REQ-11292
  if (!req.ok) return { status: 400, json: { error: req.reason } };
  if (!tangol) return { status: 503, json: { error: "Tangol no configurado" } };
  const booking = msg.op === "makeBooking" || msg.op === "cancelBooking" || msg.op === "getBookingDetails";
  try {
    const key = msg.op === "makeBooking" ? tangolBookingKey(msg.payload) : null;
    const callTangol = () => tangol.call(req.method, req.path, { query: req.query, body: req.body });
    const { res, replayed } = key && dedupe ? await dedupe.run(key, callTangol) : { res: await callTangol(), replayed: false };
    const status = res.json?.RequestStatus?.Status ?? res.json?.reqStatus?.Status ?? null;
    // Solo datos operativos (nunca nombre, correo, teléfono, neto ni comisión).
    if (replayed) log("repetida", { op: msg.op, http: res.status });
    else log("tangol", booking ? { op: msg.op, http: res.status, status, modoTest: req.body?.ModoTest ?? null } : { op: msg.op, http: res.status });
    return { status: res.status, json: booking ? sanitizeBookingResponse(res.json) : res.json };
  } catch (error) {
    log("error", { op: msg.op, proveedor: "tangol", error: error.message });
    return { status: 502, json: { error: "Tangol no disponible" } };
  }
}
