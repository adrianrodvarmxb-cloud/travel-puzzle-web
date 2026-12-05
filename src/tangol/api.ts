import type { TangolConfig } from "./lib/config";
import { countrySchema, destinationSchema, infoTourSchema, parseEach, parseTourRates } from "./lib/schemas";
import { signRequest } from "../booking/lib/signature";
import { classifyMakeBooking, type MakeBookingOutcome, type MakeBookingPayload } from "./lib/booking-request";

/** Error con el status real de la pasarela (o de Tangol, que la pasarela reenvía). */
export class TangolError extends Error {
  constructor(message: string, readonly status: number, readonly body: unknown = null) {
    super(message);
    this.name = "TangolError";
  }
}

interface Deps {
  config: TangolConfig;
  fetch: typeof fetch;
  now?: () => number;
  timeoutMs?: number;
  /**
   * REQ-3517: recibe la respuesta ÍNTEGRA de cada lectura antes de validarla (copia exacta, REQ-3474).
   * Si falla, se registra y la lectura sigue.
   */
  onRaw?: (op: TangolReadOp, params: Record<string, unknown>, body: unknown) => unknown;
}

export type TangolReadOp = "getCountries" | "getDestinations" | "getTourList" | "getTourDetailsList" | "getTourRates";

export interface GetBookingDetailsInput { bookingReference?: string; bookingConfirmation?: string; languageCode?: number }
export interface CancelBookingInput { bookingReference: string; bookingConfirmation: string; languageCode: number; currency: string; comments?: string }

/**
 * Cliente de Tangol: lectura (ola 1) y, desde la ola 8 PR 4a, reservas (REQ-10561). Todo va por la pasarela
 * firmada (`POST /tangol`), que se autentica con Tangol, sale por la IP registrada, pone `ModoTest` (REQ-10558)
 * y quita neto y comisión de las respuestas (REQ-10559).
 */
// REQ-1552, REQ-1541, REQ-1542
export function createTangolApi({ config, fetch: fetchImpl, now = Date.now, timeoutMs = 35_000, onRaw }: Deps) {
  // REQ-1552
  async function call(op: string, payload: Record<string, unknown> = {}): Promise<unknown> {
    const body = JSON.stringify({ op, payload });
    const timestamp = String(now());
    const res = await fetchImpl(`${config.gatewayUrl.replace(/\/+$/, "")}/tangol`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tp-timestamp": timestamp,
        "x-tp-signature": await signRequest(config.secret, timestamp, body),
      },
      body,
      signal: AbortSignal.timeout(timeoutMs),
    });
    const json = (await res.json().catch(() => null)) as { error?: string } | null;
    if (!res.ok) throw new TangolError(json?.error ?? `Pasarela respondió ${res.status}`, res.status, json);
    return json;
  }

  // REQ-3517: la pasarela devuelve el cuerpo de Tangol tal cual; se entrega íntegro antes de validar.
  async function read(op: TangolReadOp, payload: Record<string, unknown> = {}): Promise<unknown> {
    const body = await call(op, payload);
    if (onRaw) {
      try {
        await onRaw(op, payload, body);
      } catch (e) {
        console.error(`[tangol] no se guardó la copia de ${op}: ${(e as Error)?.message ?? String(e)}; la lectura sigue`);
      }
    }
    return body;
  }

  return {
    // REQ-1541
    async getCountries() {
      const body = (await read("getCountries")) as { ListCountries?: unknown } | null;
      return parseEach(countrySchema, body?.ListCountries);
    },
    // REQ-1541
    async getDestinations(countryCode: string) {
      const body = (await read("getDestinations", { countryCode })) as { ListDestinations?: unknown } | null;
      return parseEach(destinationSchema, body?.ListDestinations);
    },
    // REQ-1541
    async getTourList(p: { destinationId: number; languageCode: number; currency: number; includeDetails?: boolean }) {
      const body = (await read("getTourList", { ...p })) as { ListTours?: unknown } | null;
      return parseEach(infoTourSchema, body?.ListTours);
    },
    // REQ-10528: detalle (descripción, fotos, punto de encuentro, cancelación, reseñas) de hasta 50 tours.
    // La lista por destino nunca trae `TourDetails` aunque se pida (INC-017); este es el único camino.
    async getTourDetailsList(p: { tourIds: number[]; languageCode: string; currency: string }): Promise<unknown[]> {
      const body = await read("getTourDetailsList", { ...p });
      return Array.isArray(body) ? body : [];
    },
    // REQ-1542
    async getTourRates(p: { tourId: number; languageCode: string; currency: string }) {
      return parseTourRates(await read("getTourRates", { ...p }));
    },
    /**
     * REQ-10561: reserva. Nunca lanza: una respuesta de error de la pasarela o de red se clasifica como «dudosa»
     * (el orquestador consulta `getBookingDetails` antes de decidir y jamás repite `makeBooking`, REQ-10565).
     */
    async makeBooking(p: MakeBookingPayload): Promise<MakeBookingOutcome> {
      try {
        return classifyMakeBooking(await call("makeBooking", { ...p }));
      } catch (e) {
        // 422 = Tangol rechazó (Status 1): el cuerpo trae el motivo y se clasifica; lo demás es dudoso.
        if (e instanceof TangolError && e.status === 422 && e.body) return classifyMakeBooking(e.body);
        console.error(`[tangol] makeBooking ${p.bookingReference}: ${(e as Error)?.message ?? String(e)}`);
        return { kind: "doubtful", reason: "sin cuerpo" };
      }
    },
    // REQ-10561: consulta de una reserva (ante una respuesta dudosa).
    async getBookingDetails(p: GetBookingDetailsInput): Promise<unknown> {
      return call("getBookingDetails", { ...p });
    },
    // REQ-10561: cancelación por la pasarela (lleva ModoTest igual que la reserva).
    async cancelBooking(p: CancelBookingInput): Promise<unknown> {
      return call("cancelBooking", { ...p });
    },
  };
}
