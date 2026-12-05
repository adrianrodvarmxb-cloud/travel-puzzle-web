// REQ-11105: PRUEBA_COBRO_ON encendida (PO, 5-12-2026: cargó PRUEBA_COBRO_TOKEN en Cloudflare y GitHub).
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const wrangler = readFileSync("wrangler.jsonc", "utf8");

describe("REQ-11105: prueba de cobro en modo pruebas habilitada", () => {
  it("REQ-11105: PRUEBA_COBRO_ON vale \"true\" en wrangler.jsonc", () => {
    expect(wrangler).toMatch(/"PRUEBA_COBRO_ON":\s*"true"/);
  });
  it("REQ-11105: el cobro real sigue apagado (STRIPE_HOLD_ENABLED y CART_PAYMENTS_ENABLED en \"false\")", () => {
    expect(wrangler).toMatch(/"STRIPE_HOLD_ENABLED":\s*"false"/);
    expect(wrangler).toMatch(/"CART_PAYMENTS_ENABLED":\s*"false"/);
  });
});
