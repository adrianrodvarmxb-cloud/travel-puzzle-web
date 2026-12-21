import { describe, it, expect } from "vitest";
import { chargeAmount, buildCheckoutParams, isStripeEnabled, sessionExpiry, MIN_CENTAVOS } from "./checkout";

const rates = { USD: 18.5, EUR: 20, date: "05/11/2026" };

describe("chargeAmount", () => {
  it("REQ-115: MXN se cobra tal cual, en centavos", () => {
    expect(chargeAmount(1250.5, "MXN", null, 3)).toEqual({ centavos: 125050, fxRate: null });
  });
  it("REQ-115: USD se convierte con FIX Banxico + colchón y sube al peso", () => {
    // 100 × 18.5 × 1.03 = 1905.5 → 1906 pesos
    expect(chargeAmount(100, "USD", rates, 3)).toEqual({ centavos: 190600, fxRate: 18.5 });
  });
  it("REQ-115: EUR usa su propio tipo de cambio", () => {
    // 50 × 20 × 1.03 = 1030
    expect(chargeAmount(50, "EUR", rates, 3)).toEqual({ centavos: 103000, fxRate: 20 });
  });
  it("REQ-115: sin tipo de cambio no hay monto", () => {
    expect(chargeAmount(100, "USD", null, 3)).toBeNull();
  });
  it("REQ-115: menos de $10 MXN o monto inválido se rechaza", () => {
    expect(chargeAmount(9.99, "MXN", null, 3)).toBeNull();
    expect(chargeAmount(-5, "MXN", null, 3)).toBeNull();
    expect(chargeAmount(Number.NaN, "MXN", null, 3)).toBeNull();
    expect(MIN_CENTAVOS).toBe(1000);
  });
});

describe("sessionExpiry", () => {
  it("REQ-116: el enlace vence a las 24 h (en segundos unix, sin pasarse del máximo de Stripe)", () => {
    const now = new Date("2026-11-05T17:00:00Z");
    const exp = sessionExpiry(now);
    const diff = exp - Math.floor(now.getTime() / 1000);
    expect(diff).toBeLessThanOrEqual(24 * 3600);
    expect(diff).toBeGreaterThan(24 * 3600 - 120);
  });
});

describe("buildCheckoutParams", () => {
  const base = {
    paymentId: "pay_1", requestId: "req_1", ref: "TP-ABC", tripTitle: "Machu Picchu 2D", kind: "anticipo" as const,
    centavos: 190600, email: "cliente@example.com", siteUrl: "https://travelpuzzle.com.mx", expiresAt: 1800000000,
  };
  it("REQ-159: Checkout en pesos, solo tarjeta, con metadatos para el webhook", () => {
    const p = buildCheckoutParams(base);
    expect(p["mode"]).toBe("payment");
    expect(p["payment_method_types[0]"]).toBe("card");
    expect(p["payment_method_types[1]"]).toBeUndefined();
    expect(p["line_items[0][price_data][currency]"]).toBe("mxn");
    expect(p["line_items[0][price_data][unit_amount]"]).toBe("190600");
    expect(p["line_items[0][quantity]"]).toBe("1");
    expect(p["line_items[0][price_data][product_data][name]"]).toBe("Anticipo · Machu Picchu 2D (TP-ABC)");
    expect(p["customer_email"]).toBe("cliente@example.com");
    expect(p["client_reference_id"]).toBe("pay_1");
    expect(p["metadata[payment_id]"]).toBe("pay_1");
    expect(p["metadata[request_id]"]).toBe("req_1");
    expect(p["metadata[kind]"]).toBe("anticipo");
    expect(p["locale"]).toBe("es");
    expect(p["expires_at"]).toBe("1800000000");
    expect(p["success_url"]).toBe("https://travelpuzzle.com.mx/?pago=recibido&ref=TP-ABC");
    expect(p["cancel_url"]).toBe("https://travelpuzzle.com.mx/");
  });
  it("REQ-159: nombre del concepto según el tipo", () => {
    expect(buildCheckoutParams({ ...base, kind: "liquidacion" })["line_items[0][price_data][product_data][name]"]).toMatch(/^Liquidación · /);
    expect(buildCheckoutParams({ ...base, kind: "total" })["line_items[0][price_data][product_data][name]"]).toMatch(/^Pago total · /);
  });
});

describe("isStripeEnabled", () => {
  it("REQ-118: solo \"true\" enciende", () => {
    expect(isStripeEnabled("true")).toBe(true);
    expect(isStripeEnabled("false")).toBe(false);
    expect(isStripeEnabled(undefined)).toBe(false);
    expect(isStripeEnabled("TRUE")).toBe(false);
  });
});

describe("buildCheckoutParams con retención", () => {
  const input = { paymentId: "pay_1", requestId: "req_1", ref: "TP-ABC", tripTitle: "Machu Picchu 2D", kind: "total" as const, centavos: 150000, email: "ana@example.com", siteUrl: "https://travelpuzzle.com.mx", expiresAt: 1800000000 };
  it("REQ-3482: manualCapture retiene en la tarjeta sin cobrar (capture_method manual) y marca la sesión", () => {
    const p = buildCheckoutParams({ ...input, manualCapture: true });
    expect(p["payment_intent_data[capture_method]"]).toBe("manual");
    expect(p["metadata[hold]"]).toBe("1");
    expect(p["payment_intent_data[metadata][hold]"]).toBe("1");
    expect(p["line_items[0][price_data][product_data][name]"]).toContain("Retención");
    expect(p["line_items[0][price_data][unit_amount]"]).toBe("150000");
    expect(p.success_url).toBe("https://travelpuzzle.com.mx/viajes/gracias?folio=TP-ABC");
  });
  it("REQ-3482: sin manualCapture el cobro es el de siempre", () => {
    const p = buildCheckoutParams(input);
    expect(p["payment_intent_data[capture_method]"]).toBeUndefined();
    expect(p["metadata[hold]"]).toBeUndefined();
    expect(p["line_items[0][price_data][product_data][name]"]).not.toContain("Retención");
  });
});

describe("REQ-10510: el cobro en pesos acepta USD igual que EUR", () => {
  it("REQ-10510: 22 USD × 18.5 × 1.03 = 419.21 → 420 pesos; con EUR el mismo camino", () => {
    expect(chargeAmount(22, "USD", rates, 3)).toEqual({ centavos: 42000, fxRate: 18.5 });
    expect(chargeAmount(22, "EUR", rates, 3)).toEqual({ centavos: 45400, fxRate: 20 });
  });
  it("REQ-10510: sin tipo de cambio no se cobra en USD (null), nunca se adivina", () => {
    expect(chargeAmount(22, "USD", null, 3)).toBeNull();
  });
});

describe("REQ-11701: retención con tarjeta guardada (cobro por pieza del carrito)", () => {
  const base = {
    paymentId: "pay_1", requestId: "req_1", ref: "TP-ABC", tripTitle: "Minitrekking", kind: "total" as const,
    centavos: 185000, email: "cliente@example.com", siteUrl: "https://travelpuzzle.com.mx", expiresAt: 1800000000, manualCapture: true,
  };
  it("REQ-11701: primera vez: crea el cliente de Stripe y ofrece la casilla de Stripe para guardar la tarjeta (sin marcar)", () => {
    const p = buildCheckoutParams({ ...base, guardarTarjeta: { customer: null } });
    expect(p.customer_creation).toBe("always");
    expect(p["saved_payment_method_options[payment_method_save]"]).toBe("enabled");
    expect(p.customer_email).toBe("cliente@example.com");
    expect(p["payment_intent_data[capture_method]"]).toBe("manual");
    expect(p["metadata[payment_id]"]).toBe("pay_1"); // el webhook, el cobro y el barrido de siempre la reconocen
    expect("setup_future_usage" in p || "payment_intent_data[setup_future_usage]" in p).toBe(false);
  });
  it("REQ-11701: con cliente ya creado: Stripe rellena su tarjeta (un toque); sin customer_email, que Stripe no acepta junto", () => {
    const p = buildCheckoutParams({ ...base, guardarTarjeta: { customer: "cus_7" } });
    expect(p.customer).toBe("cus_7");
    expect("customer_email" in p).toBe(false);
    expect("customer_creation" in p).toBe(false);
    expect(p["saved_payment_method_options[payment_method_save]"]).toBe("enabled");
  });
  it("REQ-11701: PR 3b: con cuenta, la sesión lleva metadata user_id; sin cuenta, no", () => {
    expect(buildCheckoutParams({ ...base, guardarTarjeta: { customer: null, userId: "u1" } })["metadata[user_id]"]).toBe("u1");
    expect("metadata[user_id]" in buildCheckoutParams({ ...base, guardarTarjeta: { customer: null } })).toBe(false);
  });
  it("REQ-11701: sin la opción, la sesión es igual que hoy; un id de cliente inválido no se manda", () => {
    const hoy = buildCheckoutParams(base);
    expect("customer" in hoy || "customer_creation" in hoy || "saved_payment_method_options[payment_method_save]" in hoy).toBe(false);
    expect(() => buildCheckoutParams({ ...base, guardarTarjeta: { customer: "x" } })).toThrow();
  });
});
