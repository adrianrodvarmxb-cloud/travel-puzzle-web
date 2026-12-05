// Atiende una petición ya leída. Sin red ni servidor: todo llega por parámetros.
import { verify } from "./signature.js";
import { toFreetourRequest } from "./operations.js";
import { bookingKey } from "./dedupe.js";
import { toTangolRequest, scrubBookingResponse, tangolBookingKey, TANGOL_WRITE_OPERATIONS } from "./tangol-operations.js";

// El mensaje de Freetour ayuda a diagnosticar; se le quitan correos y teléfonos.
const scrub = (m) =>
  typeof m === "string"
    ? m.replace(/[^\s@]+@[^\s@]+/g, "[correo]").replace(/\+?\d[\d\s-]{6,}\d/g, "[número]").slice(0, 200)
    : null;

export async function handleRequest({ method, path, headers, body }, { secret, now, freetour, tangol, log, dedupe, bookingLive = false }) {
  if (method === "GET" && path === "/health") return { status: 200, json: { ok: true } };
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

  if (path === "/tangol") return handleTangol(msg, { tangol, log, dedupe, bookingLive });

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
// REQ-10558: reservas con `ModoTest` salvo `TANGOL_BOOKING_LIVE="true"` (bookingLive); `makeBooking` se deduplica
// 24 h por llave de intento; la respuesta sale sin neto ni comisión (REQ-10559).
async function handleTangol(msg, { tangol, log, dedupe, bookingLive }) {
  const req = toTangolRequest(msg?.op, msg?.payload, { bookingLive });
  if (!req.ok) return { status: 400, json: { error: req.reason } };
  if (!tangol) return { status: 503, json: { error: "Tangol no configurado" } };
  const escribe = TANGOL_WRITE_OPERATIONS.includes(msg.op);
  try {
    const key = msg.op === "makeBooking" && dedupe ? tangolBookingKey(msg.payload) : null;
    const llamar = () => tangol.call(req.method, req.path, { query: req.query, body: req.body });
    const { res, replayed } = key ? await dedupe.run(key, async () => {
      const r = await llamar();
      // Solo se recuerda una reserva que Tangol aceptó (Status 0); un error se puede reintentar.
      return r?.json?.RequestStatus?.Status === 0 ? r : { ...r, status: r.status >= 200 && r.status < 300 ? 422 : r.status, _rechazada: r.status };
    }) : { res: await llamar(), replayed: false };
    const status = res._rechazada ?? res.status;
    if (replayed) log("repetida", { op: msg.op, http: status });
    else if (escribe) log("tangol", { op: msg.op, http: status, modoTest: req.body.ModoTest, status: res.json?.RequestStatus?.Status ?? null });
    else log("tangol", { op: msg.op, http: status });
    return { status, json: escribe || msg.op === "getBookingDetails" ? scrubBookingResponse(res.json) : res.json };
  } catch (error) {
    log("error", { op: msg.op, proveedor: "tangol", error: error.message });
    return { status: 502, json: { error: "Tangol no disponible" } };
  }
}
