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

/** REQ-11701: el error de Stripe con su código HTTP, para distinguir un «no» del banco de un «no se sabe». */
export class StripeError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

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
    if (!res.ok) throw new StripeError(res.status, `Stripe ${res.status}: ${json.error?.message ?? "sin detalle"}`);
    return json;
  }
  const post = (path: string, form: Record<string, string> = {}, idempotencyKey?: string) => call("POST", path, form, idempotencyKey);
  return {
    // REQ-11701: tarjetas que el cliente aceptó guardar (casilla de Stripe); la respuesta la lee tarjetaMasNueva.
    async listCustomerCards(customerId: string): Promise<unknown> {
      if (!/^cus_[A-Za-z0-9]+$/.test(customerId)) throw new Error("Stripe: cliente inválido");
      return call("GET", `/customers/${customerId}/payment_methods?type=card&allow_redisplay=always&limit=10`);
    },
    // REQ-11701: cliente de Stripe propio de cada autorización de viaje (la tarjeta no se mezcla con otras compras).
    async createCustomer(email: string, metadata: Record<string, string> = {}): Promise<string> {
      const form: Record<string, string> = { email };
      for (const [k, v] of Object.entries(metadata)) form[`metadata[${k}]`] = v;
      const c = await post("/customers", form);
      if (typeof c.id !== "string" || !/^cus_[A-Za-z0-9]+$/.test(c.id)) throw new Error("Stripe: cliente sin id");
      return c.id;
    },
    // REQ-11701: la tarjeta que verificó la sesión de autorización del viaje.
    async retrieveSetupIntentCard(id: string): Promise<{ paymentMethod: string; ultimos4: string } | null> {
      if (!/^seti_[A-Za-z0-9]+$/.test(id)) throw new Error("Stripe: SetupIntent inválido");
      const si = (await call("GET", `/setup_intents/${id}?expand[]=payment_method`)) as { payment_method?: { id?: string; card?: { last4?: string } } };
      const pm = si.payment_method;
      return pm?.id && /^\d{4}$/.test(pm.card?.last4 ?? "") ? { paymentMethod: pm.id, ultimos4: pm.card!.last4! } : null;
    },
    // REQ-11701 (condiciones 6 y 7): ids de todas las tarjetas del cliente, con o sin permiso de mostrarse.
    async listCardIds(customerId: string): Promise<string[]> {
      if (!/^cus_[A-Za-z0-9]+$/.test(customerId)) throw new Error("Stripe: cliente inválido");
      const r = await call("GET", `/customers/${customerId}/payment_methods?type=card&limit=100`);
      return Array.isArray(r.data) ? (r.data as { id?: unknown }[]).map((m) => m?.id).filter((id): id is string => typeof id === "string" && /^pm_[A-Za-z0-9]+$/.test(id)) : [];
    },
    // REQ-11701
    async detachPaymentMethod(id: string): Promise<void> {
      if (!/^pm_[A-Za-z0-9]+$/.test(id)) throw new Error("Stripe: tarjeta inválida");
      await post(`/payment_methods/${id}/detach`);
    },
    // REQ-11701: cargo de una pieza autorizada, sin el cliente presente; un solo intento por pieza (llave folio+pieza). Un «no»
    // de Stripe (4xx) es rechazo; si no contesta o falla (red, 5xx, 409, 429) el error sube: el cargo pudo haber pasado.
    async chargeOffSession(p: { customer: string; paymentMethod: string; montoMxn: number; folio: string; itemId: string }): Promise<{ ok: boolean; paymentIntent?: string }> {
      if (!/^cus_[A-Za-z0-9]+$/.test(p.customer) || !/^pm_[A-Za-z0-9]+$/.test(p.paymentMethod)) throw new Error("Stripe: cliente o tarjeta inválidos");
      try {
        const pi = await post("/payment_intents", {
          amount: String(Math.round(p.montoMxn * 100)), currency: "mxn", customer: p.customer, payment_method: p.paymentMethod,
          off_session: "true", confirm: "true", "metadata[folio]": p.folio, "metadata[pieza]": p.itemId,
        }, `cargo-${p.folio}-${p.itemId}`);
        return { ok: pi.status === "succeeded", paymentIntent: typeof pi.id === "string" ? pi.id : undefined };
      } catch (e) {
        if (e instanceof StripeError && e.status >= 400 && e.status < 500 && e.status !== 409 && e.status !== 429) return { ok: false }; // rechazo o 3DS
        throw e;
      }
    },
    // REQ-159
    async createCheckoutSession(params: Record<string, string>): Promise<{ id: string; url: string }> {
      const s = await post("/checkout/sessions", params);
      if (typeof s.id !== "string" || typeof s.url !== "string") throw new Error("Stripe: sesión sin id/url");
      return { id: s.id, url: s.url };
    },
    // REQ-12537: la tarjeta de una retención viva del carrito.
    async retrieveHoldCard(id: string): Promise<{ paymentMethod: string; ultimos4: string } | null> {
      const pi = (await call("GET", `/payment_intents/${encodeURIComponent(id)}?expand[]=payment_method`)) as { status?: string; payment_method?: { id?: string; card?: { last4?: string } } };
      const pm = pi.payment_method;
      return pi.status === "requires_capture" && pm?.id && /^\d{4}$/.test(pm.card?.last4 ?? "") ? { paymentMethod: pm.id, ultimos4: pm.card!.last4! } : null;
    },
    // REQ-12537: cobra lo retenido. Si Stripe dice que no, manda su estado real; si no se sabe, el error sube.
    async captureHold(id: string, amountCentavos: number, idempotencyKey: string): Promise<{ ok: boolean; paymentIntent?: string }> {
      try {
        await post(`/payment_intents/${encodeURIComponent(id)}/capture`, { amount_to_capture: String(amountCentavos) }, idempotencyKey);
      } catch (e) {
        const status = String((await call("GET", `/payment_intents/${encodeURIComponent(id)}`)).status ?? "");
        if (status === "canceled") return { ok: false };
        if (status !== "succeeded") throw e;
      }
      return { ok: true, paymentIntent: id };
    },
    // REQ-12537: libera lo retenido y sin cobrar de un cliente (el del carrito es exclusivo de su viaje).
    async releaseCustomerHolds(customerId: string): Promise<void> {
      if (!/^cus_[A-Za-z0-9]+$/.test(customerId)) throw new Error("Stripe: cliente inválido");
      const r = await call("GET", `/payment_intents?customer=${customerId}&limit=100`);
      for (const pi of (Array.isArray(r.data) ? r.data : []) as { id: string; status: string }[])
        if (pi.status === "requires_capture") await post(`/payment_intents/${encodeURIComponent(pi.id)}/cancel`);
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
    // REQ-11765: en qué quedó una retención que no se pudo liberar («canceled», «succeeded», «requires_capture»…).
    async paymentIntentStatus(id: string): Promise<string> {
      return String((await call("GET", `/payment_intents/${encodeURIComponent(id)}`)).status ?? "");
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
