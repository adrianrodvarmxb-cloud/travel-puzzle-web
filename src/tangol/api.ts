import type { TangolConfig } from "./lib/config";
import { countrySchema, destinationSchema, infoTourSchema, parseEach, parseTourRates } from "./lib/schemas";
import { parseEntradas, parseEstadios, parsePartidos } from "./lib/partidos";
import { plazoTangol } from "./lib/cancelacion-respaldo"; // REQ-11835
import { signRequest } from "../booking/lib/signature";
import { makeBookingPayload, parseMakeBooking, parseCancelBooking, parseBookingDetails, type MakeBookingInput } from "./lib/booking";

/** Error con el status real de la pasarela (o de Tangol, que la pasarela reenvía). */
export class TangolError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "TangolError";
  }
}

/** REQ-11158: quita lo que vaya entre comillas y los correos (pueden ser datos del viajero). */
function sinValores(t: string): string {
  return t.replace(/'[^']*'|"[^"]*"/g, "…").replace(/[^\s@]+@[^\s@]+/g, "[correo]").replace(/\s+/g, " ").trim().slice(0, 120);
}

/**
 * REQ-11151, REQ-11158: qué dijo Tangol en un 4xx sin RequestStatus: su mensaje y los NOMBRES de los campos (nunca valores).
 * Lee Web API 2 (Message/ModelState), ProblemDetails (title/errors), camelCase, un texto JSON suelto y el `raw` con que la
 * pasarela envuelve un cuerpo no JSON; si no reconoce nada, dice qué claves trajo.
 */
function tangolErrorDetail(json: unknown): string {
  if (typeof json === "string") return json.trim() ? ` (Tangol: ${sinValores(json)})` : "";
  if (!json || typeof json !== "object" || Array.isArray(json)) return "";
  const o = json as Record<string, unknown>;
  if (typeof o.raw === "string") return noJson(o.raw);
  const texto = [o.Message, o.message, o.title, o.detail].find((v): v is string => typeof v === "string" && v.trim() !== "");
  const msg = texto ? sinValores(texto) : "";
  const estado = [o.ModelState, o.modelState, o.errors].find((v) => v && typeof v === "object");
  const campos = estado ? Object.keys(estado).slice(0, 8).join(", ") : "";
  if (msg || campos) return ` (Tangol: ${[msg, campos && `campos: ${campos}`].filter(Boolean).join(" · ")})`;
  const claves = Object.keys(o).slice(0, 8).join(", ");
  return claves ? ` (Tangol, claves: ${claves})` : "";
}

/** REQ-11151: si la respuesta no es JSON (p. ej. una página de error del servidor), su título o primeras palabras, sin datos. */
function noJson(raw: string): string {
  const t = /<title>([^<]{1,80})<\/title>/i.exec(raw)?.[1] ?? raw.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  return t ? ` (respuesta no JSON: ${t})` : " (respuesta vacía)";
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

export type TangolReadOp = "getCountries" | "getDestinations" | "getTourList" | "getTourDetailsList" | "getTourRates" | "getAvailableGamesAndTickets" | "getWebPartidosDispo" | "getEstadios";

/**
 * Cliente de solo lectura de Tangol (ola 1). Todo va por la pasarela firmada (`POST /tangol`), que se
 * autentica con Tangol y sale por la IP registrada. Reservas y cancelaciones: ola 8, PR 4a (REQ-10558, REQ-10559), las llama el orquestador de REQ-10565 (en real desde el 12-12-2026, REQ-11328).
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
    const raw = await res.text().catch(() => "");
    const json = ((): { error?: string; RequestStatus?: unknown } | null => { try { return JSON.parse(raw); } catch { return null; } })();
    // REQ-11151: Tangol puede contestar una reserva rechazada con 4xx y su RequestStatus: eso es un resultado, no un error.
    if (!res.ok && json && typeof json === "object" && json.RequestStatus && /^(makeBooking|cancelBooking)$/.test(op)) return json;
    if (!res.ok) throw new TangolError((typeof json?.error === "string" ? json.error : null) ?? `Pasarela respondió ${res.status}${tangolErrorDetail(json)}${json ? "" : noJson(raw)}`, res.status);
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
      // REQ-11516: una respuesta que no es arreglo es una falla, no «sin detalle»; si no, el sync borraría la ficha guardada.
      if (!Array.isArray(body)) throw new TangolError("getTourDetailsList: la pasarela no devolvió un arreglo", 502);
      return body;
    },
    // REQ-1542
    async getTourRates(p: { tourId: number; languageCode: string; currency: string }) {
      const r = parseTourRates(await read("getTourRates", { ...p }));
      return { ...r, options: r.options.map((o) => ({ ...o, hoursCancelation: plazoTangol(p.tourId, o.hoursCancelation) })) }; // REQ-11835
    },
    // REQ-11172: partidos con sus entradas. REQ-3404: `parsePartidos` deja fuera Neto, Comision y Link.
    async getAvailableGamesAndTickets(p: { languageCode: string; currency: string }) {
      return parsePartidos(await read("getAvailableGamesAndTickets", { ...p }));
    },
    // REQ-11172: estadios, para ubicar el partido cuando su ciudad llega como código.
    async getEstadios() {
      return parseEstadios(await read("getEstadios"));
    },
    // REQ-11172: entradas de un partido (la lista general solo trae las de algunos). REQ-3404: sin neto ni comisión.
    async getWebPartidosDispo(p: { partidoId: number; languageCode: string; currency: string }) {
      return parseEntradas(await read("getWebPartidosDispo", { ...p }));
    },
    // REQ-10559 (ola 8, PR 4a): reservas. Van por `call` (nunca `read`): la respuesta lleva datos del viajero y
    // nunca se guarda como copia cruda; la pasarela ya quita neto y comisión y aquí se arma campo por campo.
    async makeBooking(input: MakeBookingInput) {
      return parseMakeBooking(await call("makeBooking", { ...makeBookingPayload(input) }));
    },
    // REQ-10559: LanguageCode ENTERO 0–4 en CancelBooking (ESP=0).
    async cancelBooking(p: { bookingReference: string; bookingConfirmation: string; currency: string; languageCode?: number; comments?: string; modoTest?: boolean }) {
      const payload: Record<string, unknown> = { bookingReference: p.bookingReference, bookingConfirmation: p.bookingConfirmation, languageCode: p.languageCode ?? 0, currency: p.currency };
      if (p.comments) payload.comments = p.comments;
      payload.modoTest = p.modoTest === false ? false : true;
      return parseCancelBooking(await call("cancelBooking", payload));
    },
    // REQ-10559: ante una respuesta dudosa de MakeBooking se consulta antes de cobrar o liberar (G3).
    async getBookingDetails(p: { bookingReference?: string; bookingConfirmation?: string; languageCode?: number }) {
      const payload: Record<string, unknown> = {};
      if (p.bookingReference) payload.bookingReference = p.bookingReference;
      if (p.bookingConfirmation) payload.bookingConfirmation = p.bookingConfirmation;
      payload.languageCode = p.languageCode ?? 0;
      return parseBookingDetails(await call("getBookingDetails", payload));
    },
    // REQ-11452: diagnóstico de solo lectura. La respuesta cruda va SOLO al llamador (el script la enmascara antes de
    // imprimirla con `enmascararDetalles`); nunca se guarda como copia cruda (`read`/`onRaw`).
    async getBookingDetailsCrudo(p: { bookingReference?: string; bookingConfirmation?: string; languageCode?: number }) {
      const payload: Record<string, unknown> = {};
      if (p.bookingReference) payload.bookingReference = p.bookingReference;
      if (p.bookingConfirmation) payload.bookingConfirmation = p.bookingConfirmation;
      payload.languageCode = p.languageCode ?? 0;
      const crudo = await call("getBookingDetails", payload);
      return { crudo, interpretado: parseBookingDetails(crudo) };
    },
  };
}
