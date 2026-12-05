/**
 * REQ-11081 · Orquestación de la prueba automática de cobro (modo de pruebas de Stripe).
 * Dependencias por parámetro (I/O fuera): la ruta `/api/ops/prueba-cobro` arma `pruebaCobroDeps()` y llama aquí.
 * El servidor nunca paga ni decide pagar: crea, informa y reembolsa solo lo que esta prueba creó.
 */
import type { RequestInput } from "@/trips/schemas/request";
import type { LinkResult } from "./service";
import { esSolicitudDePrueba, modoDeSesion, puedeReembolsar, solicitudDePrueba, type ModoStripe, type SolicitudMarcada } from "./lib/prueba-cobro";

export const PRUEBA_COBRO_MONTO_MXN = 10; // Stripe no acepta menos de 10 MXN (pedido-encender-banderas §B)
export const PRUEBA_COBRO_CODIGO_DEFAULT = "IWP-PE-T01-029"; // Chullpas de Sillustani (Inca World), el del runbook

export interface PagoPrueba {
  id: string; requestId: string; status: string; stripeSessionId: string; paymentIntent: string | null; checkoutUrl: string; amountCentavos: number;
}
export interface SolicitudPrueba extends SolicitudMarcada { id: string; ref: string; status: string }

export interface PruebaCobroDeps {
  now: Date;
  /** Correo que recibe los correos de la solicitud y del pago: el del equipo, nunca el de un cliente. */
  teamEmail: string;
  findTripIdByCode(code: string): Promise<string | null>;
  submit(input: RequestInput): Promise<{ ok: true; ref: string } | { ok: false; error: string }>;
  findRequestByRef(ref: string): Promise<SolicitudPrueba | null>;
  findRequestById(id: string): Promise<SolicitudPrueba | null>;
  createLink(input: { requestId: string; amount: number; currency: "MXN"; kind: "anticipo" }): Promise<LinkResult>;
  latestPaymentOfRequest(requestId: string): Promise<PagoPrueba | null>;
  findPayment(id: string): Promise<PagoPrueba | null>;
  refund(paymentIntent: string, idempotencyKey: string): Promise<{ id: string }>;
  /** Pasa a «refunded» solo desde «paid»; devuelve si cambió. */
  markRefunded(paymentId: string): Promise<boolean>;
  setRequestStatus(id: string, status: string): Promise<unknown>;
}

export type CrearResult =
  | { ok: true; ref: string; requestId: string; paymentId: string; sessionId: string; checkoutUrl: string; modo: ModoStripe; centavos: number }
  | { ok: false; code: "trip_not_found" | "submit_failed" | "request_not_found" | "payment_not_found" | LinkResultCode; detail?: string };
type LinkResultCode = Extract<LinkResult, { ok: false }>["code"];

/** Paso 1 del runbook: solicitud «Prueba TP» y su enlace de $10 MXN tipo anticipo (REQ-10986 §B). */
export async function crearPrueba(input: { code?: string }, d: PruebaCobroDeps): Promise<CrearResult> {
  const code = input.code?.trim() || PRUEBA_COBRO_CODIGO_DEFAULT;
  const tripId = await d.findTripIdByCode(code);
  if (!tripId) return { ok: false, code: "trip_not_found", detail: code };
  const sent = await d.submit(solicitudDePrueba({ tripId, email: d.teamEmail, now: d.now }));
  if (!sent.ok) return { ok: false, code: "submit_failed", detail: sent.error };
  const req = await d.findRequestByRef(sent.ref);
  if (!req) return { ok: false, code: "request_not_found", detail: sent.ref };
  const link = await d.createLink({ requestId: req.id, amount: PRUEBA_COBRO_MONTO_MXN, currency: "MXN", kind: "anticipo" });
  if (!link.ok) return { ok: false, code: link.code };
  const pago = await d.latestPaymentOfRequest(req.id);
  if (!pago) return { ok: false, code: "payment_not_found", detail: req.id };
  return { ok: true, ref: req.ref, requestId: req.id, paymentId: pago.id, sessionId: pago.stripeSessionId, checkoutUrl: pago.checkoutUrl, modo: modoDeSesion(pago.stripeSessionId), centavos: link.centavos };
}

export type EstadoResult =
  | { ok: true; paymentId: string; paymentStatus: string; paymentIntent: string | null; requestStatus: string; ref: string; modo: ModoStripe }
  | { ok: false; code: "payment_not_found" | "request_not_found" | "not_test_request" };

/** Paso 6 del runbook: ¿ya llegó el webhook? (pago «paid» y solicitud «paid»). Solo responde por solicitudes de prueba. */
export async function estadoPrueba(paymentId: string, d: PruebaCobroDeps): Promise<EstadoResult> {
  const pago = await d.findPayment(paymentId);
  if (!pago) return { ok: false, code: "payment_not_found" };
  const req = await d.findRequestById(pago.requestId);
  if (!req) return { ok: false, code: "request_not_found" };
  if (!esSolicitudDePrueba(req)) return { ok: false, code: "not_test_request" };
  return { ok: true, paymentId: pago.id, paymentStatus: pago.status, paymentIntent: pago.paymentIntent, requestStatus: req.status, ref: req.ref, modo: modoDeSesion(pago.stripeSessionId) };
}

export type ReembolsoResult =
  | { ok: true; paymentId: string; refundId: string; ref: string; yaReembolsado: boolean }
  | { ok: false; code: "payment_not_found" | "request_not_found" | "live" | "not_paid" | "no_intent" | "not_test_request" | "stripe_error"; detail?: string };

/** Paso 7 del runbook: reembolso total, solo de lo que esta prueba creó y solo en modo de pruebas. Idempotente. */
export async function reembolsarPrueba(paymentId: string, d: PruebaCobroDeps, opts: { vivo?: boolean } = {}): Promise<ReembolsoResult> {
  const pago = await d.findPayment(paymentId);
  if (!pago) return { ok: false, code: "payment_not_found" };
  const req = await d.findRequestById(pago.requestId);
  if (!req) return { ok: false, code: "request_not_found" };
  if (pago.status === "refunded") return { ok: true, paymentId: pago.id, refundId: "", ref: req.ref, yaReembolsado: true };
  const puede = puedeReembolsar(pago, req, { vivo: opts.vivo === true, centavos: pago.amountCentavos }); // REQ-11120
  if (!puede.ok) return { ok: false, code: puede.code };
  let refund: { id: string };
  try {
    refund = await d.refund(pago.paymentIntent as string, `refund_${pago.id}`); // una sola vez aunque se repita la llamada
  } catch (e) {
    return { ok: false, code: "stripe_error", detail: (e as Error).message };
  }
  const cambio = await d.markRefunded(pago.id);
  if (cambio) await d.setRequestStatus(req.id, "closed");
  return { ok: true, paymentId: pago.id, refundId: refund.id, ref: req.ref, yaReembolsado: !cambio };
}
