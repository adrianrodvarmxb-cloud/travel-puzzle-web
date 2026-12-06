// REQ-11129: STRIPE_HOLD_ENABLED encendida en real (PO, 5-12-2026 ~23:55 CDMX, en vivo: «no quiero hacer prueba en modo prueba.
// Hazlo ya todo en real y prende»; cargó STRIPE_SECRET_KEY y STRIPE_WEBHOOK_SECRET reales en Cloudflare y revisó el webhook real).
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const wrangler = readFileSync("wrangler.jsonc", "utf8");

describe("REQ-11129: retención en tarjeta encendida en real", () => {
  it("REQ-11129: STRIPE_HOLD_ENABLED vale \"true\" y STRIPE_ENABLED sigue en \"true\"", () => {
    expect(wrangler).toMatch(/"STRIPE_HOLD_ENABLED":\s*"true"/);
    expect(wrangler).toMatch(/"STRIPE_ENABLED":\s*"true"/);
  });
  it("REQ-11129: el carrito sigue apagado hasta su propio PR (REQ-11130)", () => {
    expect(wrangler).toMatch(/"CART_PAYMENTS_ENABLED":\s*"false"/);
  });
});
