/**
 * REQ-10966 · Cliente de la Hotel Booking API de Hotelbeds (APItude). Recibe llaves, fetch y reloj por parámetro.
 * Solo apunta al ambiente de PRUEBA (api.test.hotelbeds.com): ahí las reservas no son reales ni cobran.
 * Las llaves viven en los secretos HOTELBEDS_API_KEY y HOTELBEDS_SECRET (los carga el PO); nunca en el repo.
 */
import { hotelbedsHeaders } from "./lib/firma";

// shortcut: solo el ambiente de prueba; el de producción (api.hotelbeds.com) entra cuando Hotelbeds certifique.
export const HOTELBEDS_TEST_BASE = "https://api.test.hotelbeds.com/hotel-api/1.0";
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

// REQ-10966
export function createHotelbedsApi({ apiKey, secret, fetch: fetchImpl, now = Date.now }: Deps) {
  if (!apiKey || !secret) throw new Error("Faltan HOTELBEDS_API_KEY o HOTELBEDS_SECRET");
  async function call(method: "GET" | "POST" | "DELETE", path: string, body?: unknown): Promise<unknown> {
    const headers = await hotelbedsHeaders(apiKey, secret, Math.floor(now() / 1000));
    let res: Response;
    try {
      res = await fetchImpl(`${HOTELBEDS_TEST_BASE}${path}`, {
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
  }
  return {
    status: () => call("GET", "/status"),
    disponibilidad: (pedido: unknown) => call("POST", "/hotels", pedido),
    checkrates: (rateKey: string) => call("POST", "/checkrates", { rooms: [{ rateKey }] }),
    reservar: (pedido: unknown) => call("POST", "/bookings", pedido),
    cancelar: (reference: string, flag: "SIMULATION" | "CANCELLATION") =>
      call("DELETE", `/bookings/${encodeURIComponent(reference)}?cancellationFlag=${flag}`),
  };
}
