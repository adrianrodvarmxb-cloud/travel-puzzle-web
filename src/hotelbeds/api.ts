/**
 * REQ-10966 · Cliente de la Hotel Booking API de Hotelbeds (APItude). Recibe llaves, fetch y reloj por parámetro.
 * Solo apunta al ambiente de PRUEBA (api.test.hotelbeds.com): ahí las reservas no son reales ni cobran.
 * Las llaves viven en los secretos HOTELBEDS_API_KEY y HOTELBEDS_SECRET (los carga el PO); nunca en el repo.
 */
import { hotelbedsHeaders } from "./lib/firma";

// shortcut: solo el ambiente de prueba; el de producción (api.hotelbeds.com) entra cuando Hotelbeds certifique.
export const HOTELBEDS_TEST_BASE = "https://api.test.hotelbeds.com/hotel-api/1.0";
/** REQ-11698: Activities API, mismo ambiente de prueba; usa sus propias llaves (una por API, según Hotelbeds). */
export const HOTELBEDS_ACTIVITIES_TEST_BASE = "https://api.test.hotelbeds.com/activity-api/3.0";
/** REQ-11699: Transfers API, mismo ambiente de prueba, con sus propias llaves. */
export const HOTELBEDS_TRANSFERS_TEST_BASE = "https://api.test.hotelbeds.com/transfer-api/1.0";
export const HOTELBEDS_TIMEOUT_MS = 30_000;

export class HotelbedsError extends Error {
  constructor(message: string, readonly status: number, readonly body: unknown) {
    super(message);
    this.name = "HotelbedsError";
  }
}

interface Deps {
  apiKey: string;
  secret: string;
  fetch: typeof fetch;
  now?: () => number;
}

/** REQ-10966 / REQ-11698: llamada firmada a una API de Hotelbeds (cada API tiene su base y sus propias llaves). */
function signedCaller(base: string, { apiKey, secret, fetch: fetchImpl, now = Date.now }: Deps) {
  if (!apiKey || !secret) throw new Error("Faltan la llave o el secreto de Hotelbeds");
  return async function call(method: "GET" | "POST" | "PUT" | "DELETE", path: string, body?: unknown): Promise<unknown> {
    const headers = await hotelbedsHeaders(apiKey, secret, Math.floor(now() / 1000));
    let res: Response;
    try {
      res = await fetchImpl(`${base}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(HOTELBEDS_TIMEOUT_MS),
      });
    } catch (e) {
      throw new HotelbedsError(`Hotelbeds sin respuesta: ${(e as Error).message}`, 0, null);
    }
    const text = await res.text();
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    // Errores de negocio (sin cupo, tarifa vencida) llegan con 4xx y { error }: se devuelven para que el flujo los lea.
    if (!res.ok && !(json && typeof json === "object" && "error" in json)) throw new HotelbedsError(`Hotelbeds respondió ${res.status}`, res.status, json);
    return json;
  };
}

// REQ-10966
export function createHotelbedsApi(deps: Deps) {
  const call = signedCaller(HOTELBEDS_TEST_BASE, deps);
  return {
    status: () => call("GET", "/status"),
    disponibilidad: (pedido: unknown) => call("POST", "/hotels", pedido),
    checkrates: (rateKey: string) => call("POST", "/checkrates", { rooms: [{ rateKey }] }),
    reservar: (pedido: unknown) => call("POST", "/bookings", pedido),
    cancelar: (reference: string, flag: "SIMULATION" | "CANCELLATION") =>
      call("DELETE", `/bookings/${encodeURIComponent(reference)}?cancellationFlag=${flag}`),
  };
}

// REQ-11698
export function createHotelbedsActivitiesApi(deps: Deps) {
  const call = signedCaller(HOTELBEDS_ACTIVITIES_TEST_BASE, deps);
  const ref = (reference: string) => `/bookings/en/${encodeURIComponent(reference)}`;
  return {
    disponibilidad: (pedido: unknown) => call("POST", "/activities/availability", pedido),
    detalle: (pedido: unknown) => call("POST", "/activities/details", pedido),
    reservar: (pedido: unknown) => call("PUT", "/bookings", pedido),
    detalleReserva: (reference: string) => call("GET", ref(reference)),
    cancelar: (reference: string, flag: "SIMULATION" | "CANCELLATION") => call("DELETE", `${ref(reference)}?cancellationFlag=${flag}`),
  };
}

// REQ-11699
export function createHotelbedsTransfersApi(deps: Deps) {
  const call = signedCaller(HOTELBEDS_TRANSFERS_TEST_BASE, deps);
  const ref = (reference: string) => `/bookings/en/reference/${encodeURIComponent(reference)}`;
  return {
    /** `ruta` sale de `rutaDisponibilidadTraslado` (valida cada parte antes de armarla). */
    disponibilidad: (ruta: string) => call("GET", ruta),
    reservar: (pedido: unknown) => call("POST", "/bookings", pedido),
    detalleReserva: (reference: string) => call("GET", ref(reference)),
    cancelar: (reference: string, simulacion: boolean) => call("DELETE", `${ref(reference)}${simulacion ? "?simulation=true" : ""}`),
  };
}
