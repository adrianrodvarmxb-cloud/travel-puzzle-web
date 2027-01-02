/**
 * REQ-11174 · Cliente de la API de TourCMS (Palisis) para Extime Travel.
 * Recibe config, fetch y reloj por parámetro (inyección): se prueba sin red y nunca lee el entorno por su cuenta.
 * Solo existe si EXTIME_TOURCMS_ENABLED = "true" y están el Agent ID, la clave y el canal (ver lib/config.ts).
 */
import { fechaDeTourcms } from "@/acompanamiento/lib/lectores"; // REQ-12533
import type { TourcmsConfig } from "./lib/config";
import { tourcmsHeaders, type TourcmsVerb } from "./lib/signature";
import { cancelBookingXml, commitBookingXml, parseTourcmsXml, startBookingXml, text, type StartBookingInput, type XmlNode } from "./lib/xml";
import { pasesTourcms } from "./lib/pases";
import {
  availabilityPath,
  cancelOutcome,
  commitOutcome,
  parseAvailability,
  startOutcome,
  type AvailabilityQuery,
} from "./lib/booking-flow";

export class TourcmsError extends Error {
  constructor(message: string, readonly status: number, readonly code: string | null) {
    super(message);
    this.name = "TourcmsError";
  }
}

export const TOURCMS_TIMEOUT_MS = 30_000;

interface Deps {
  config: TourcmsConfig;
  fetch: typeof fetch;
  now?: () => number;
}

/** REQ-11924: lo que el agente le debe al operador por esa reserva, según Show Booking; null si no lo dice. */
// REQ-11924
export function porPagarTourcms(b: XmlNode): { monto: number; moneda: string; vence: string | null } | null {
  const saldo = text(b.balance);
  if (text(b.balance_owed_by) !== "A" || saldo === "" || !Number.isFinite(Number(saldo))) return null;
  return { monto: Number(saldo), moneda: text(b.sale_currency), vence: text(b.balance_due) || null };
}

// REQ-11174
export function createTourcmsApi({ config, fetch: fetchImpl, now = Date.now }: Deps) {
  async function call(verb: TourcmsVerb, path: string, body?: string, channelId = config.channelId): Promise<XmlNode> {
    const outboundTime = Math.floor(now() / 1000);
    const headers = await tourcmsHeaders({ apiKey: config.apiKey, channelId, agentId: config.agentId, verb, path, outboundTime });
    let res: Response;
    try {
      res = await fetchImpl(`${config.baseUrl}${path}`, { method: verb, headers, body, signal: AbortSignal.timeout(TOURCMS_TIMEOUT_MS) });
    } catch (e) {
      throw new TourcmsError(`TourCMS sin respuesta: ${(e as Error).message}`, 0, null);
    }
    const raw = await res.text();
    if (!res.ok) throw new TourcmsError(`TourCMS respondió ${res.status}`, res.status, null);
    return parseTourcmsXml(raw);
  }

  /** Lanza si TourCMS no respondió OK (para lecturas). */
  function ok(response: XmlNode): XmlNode {
    const error = text(response.error);
    if (error !== "OK") throw new TourcmsError(`TourCMS: ${error || "sin código"}`, 200, error || null);
    return response;
  }

  return {
    /** Prueba de conexión y límite de llamadas (no usa canal). */
    rateLimitStatus: async () => ok(await call("GET", "/api/rate_limit_status.xml", undefined, 0)),
    /** Productos del canal. */
    listTours: async () => ok(await call("GET", "/c/tours/list.xml")),
    /** Show Tour: política de cancelación, tarifas (rate_id) y campos obligatorios. */
    showTour: async (tourId: number) => ok(await call("GET", `/c/tour/show.xml?id=${encodeURIComponent(String(tourId))}`)),
    /** Show Dates & Deals: fechas y precios para pintar el calendario. */
    datesAndDeals: async (tourId: number) =>
      ok(await call("GET", `/c/tour/datesprices/datesndeals/search.xml?id=${encodeURIComponent(String(tourId))}`)),
    /** 1) Check availability. */
    checkAvailability: async (q: AvailabilityQuery) => parseAvailability(ok(await call("GET", availabilityPath(q)))),
    /** 2) Start new booking (reserva temporal). */
    startBooking: async (input: StartBookingInput) => startOutcome(await call("POST", "/c/booking/new/start.xml", startBookingXml(input))),
    /** 3) Commit new booking (confirma). */
    commitBooking: async (bookingId: string) => commitOutcome(await call("POST", "/c/booking/new/commit.xml", commitBookingXml(bookingId))),
    /** REQ-11187: Show Booking, con los códigos por pasajero y los pases por URL del operador. */
    showBooking: async (bookingId: string) => {
      const r = ok(await call("GET", `/c/booking/show.xml?booking_id=${encodeURIComponent(bookingId)}`));
      const b = (r.booking ?? {}) as XmlNode;
      return { voucherUrl: text(b.voucher_url), pases: pasesTourcms(b), porPagar: porPagarTourcms(b), fecha: fechaDeTourcms(b) };
    },
    /** Cancelación por API, obligatoria según Palisis. */
    cancelBooking: async (bookingId: string, note?: string) =>
      cancelOutcome(await call("POST", "/c/booking/cancel.xml", cancelBookingXml(bookingId, note))),
    /** Reserva temporal que no se confirmó: se borra (cancel no aplica a temporales). */
    deleteTemporaryBooking: async (bookingId: string) =>
      ok(await call("POST", `/c/booking/delete.xml?booking_id=${encodeURIComponent(bookingId)}`)),
  };
}

export type TourcmsApi = ReturnType<typeof createTourcmsApi>;
