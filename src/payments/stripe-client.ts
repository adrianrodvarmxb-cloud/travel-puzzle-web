/** Llamadas a la API de Stripe con fetch (sin SDK: más ligero en Workers). https://docs.stripe.com/api */
import { baseLocal } from "@/ops/lib/base-local";

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

const API = "https://api.stripe.com/v1";

/**
 * REQ-11532: el staging de la prueba de carga apunta a stripe-mock en la misma máquina (Stripe pide no hacer pruebas de
 * carga contra su API). Solo se acepta http a 127.0.0.1 o localhost; cualquier otra base se ignora para que la llave
 * nunca salga a otro host. Producción no define `STRIPE_API_BASE`.
 */
export const stripeApiBase = (base: string | undefined): string => baseLocal(base, API);

export function createStripeClient({ secretKey, fetch, apiBase }: { secretKey: string; fetch: Fetch; apiBase?: string }) {
  const api = stripeApiBase(apiBase);
  async function call(method: "GET" | "POST", path: string, form?: Record<string, string>, idempotencyKey?: string) {
    if (!secretKey) throw new Error("Falta STRIPE_SECRET_KEY");
    const res = await fetch(`${api}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${secretKey}`, "Stripe-Version": "2024-06-20",
        ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}), // REQ-3483: un reintento nunca cobra ni libera dos veces
      },
      ...(form ? { body: new URLSearchParams(form).toString() } : {}),
      signal: AbortSignal.timeout(15000),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } } & Record<string, unknown>;
    if (!res.ok) throw new Error(`Stripe ${res.status}: ${json.error?.message ?? "sin detalle"}`);
    return json;
  }
  const post = (path: string, form: Record<string, string> = {}, idempotencyKey?: string) => call("POST", path, form, idempotencyKey);
  return {
    // REQ-11701: tarjetas que el cliente aceptó guardar (casilla de Stripe); la respuesta la lee tarjetaMasNueva.
    async listCustomerCards(customerId: string): Promise<unknown> {
      if (!/^cus_[A-Za-z0-9]+$/.test(customerId)) throw new Error("Stripe: cliente inválido");
      return call("GET", `/customers/${customerId}/payment_methods?type=card&allow_redisplay=always&limit=10`);
    },
    // REQ-11701: todas las tarjetas del cliente (para «Quitar tarjeta»), con o sin permiso de mostrarse.
    async listAllCustomerCards(customerId: string): Promise<unknown> {
      if (!/^cus_[A-Za-z0-9]+$/.test(customerId)) throw new Error("Stripe: cliente inválido");
      return call("GET", `/customers/${customerId}/payment_methods?type=card&limit=100`);
    },
    // REQ-11701
    async detachPaymentMethod(id: string): Promise<void> {
      if (!/^pm_[A-Za-z0-9]+$/.test(id)) throw new Error("Stripe: tarjeta inválida");
      await post(`/payment_methods/${id}/detach`);
    },
    // REQ-159
    async createCheckoutSession(params: Record<string, string>): Promise<{ id: string; url: string }> {
      const s = await post("/checkout/sessions", params);
      if (typeof s.id !== "string" || typeof s.url !== "string") throw new Error("Stripe: sesión sin id/url");
      return { id: s.id, url: s.url };
    },
    // REQ-116
    async expireCheckoutSession(id: string): Promise<void> {
      await post(`/checkout/sessions/${encodeURIComponent(id)}/expire`);
    },
    // REQ-3483: cobra lo retenido (o una parte) al confirmar con el proveedor.
    async capturePaymentIntent(id: string, amountCentavos: number, idempotencyKey: string): Promise<void> {
      await post(`/payment_intents/${encodeURIComponent(id)}/capture`, { amount_to_capture: String(amountCentavos) }, idempotencyKey);
    },
    // REQ-3483: libera la retención sin cargo.
    async cancelPaymentIntent(id: string, idempotencyKey: string): Promise<void> {
      await post(`/payment_intents/${encodeURIComponent(id)}/cancel`, {}, idempotencyKey);
    },
    // REQ-11081: reembolso total de un cobro (la prueba automática reembolsa lo que ella misma pagó).
    async refundPaymentIntent(paymentIntent: string, idempotencyKey: string): Promise<{ id: string }> {
      const r = await post("/refunds", { payment_intent: paymentIntent }, idempotencyKey);
      if (typeof r.id !== "string") throw new Error("Stripe: reembolso sin id");
      return { id: r.id };
    },
    // REQ-11193: reembolso parcial o total (el % de la política del proveedor, con el OK del PO).
    async refundAmount(paymentIntent: string, amountCentavos: number, idempotencyKey: string): Promise<{ id: string }> {
      const r = await post("/refunds", { payment_intent: paymentIntent, amount: String(amountCentavos) }, idempotencyKey);
      if (typeof r.id !== "string") throw new Error("Stripe: reembolso sin id");
      return { id: r.id };
    },
  };
}
