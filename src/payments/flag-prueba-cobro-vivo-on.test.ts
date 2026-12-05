// REQ-11120: PRUEBA_COBRO_VIVO_ON encendida (PO, 5-12-2026, sesión viva: «hagámoslo de una vez en ambiente real» y «Pago $10 y reembolsas»).
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const wrangler = readFileSync("wrangler.jsonc", "utf8");

describe("REQ-11120: reembolso de la prueba en vivo habilitado", () => {
  it("REQ-11120: PRUEBA_COBRO_VIVO_ON vale \"true\" en wrangler.jsonc", () => {
    expect(wrangler).toMatch(/"PRUEBA_COBRO_VIVO_ON":\s*"true"/);
  });
  it("REQ-11120: el carrito y la retención siguen apagados hasta que la prueba en vivo salga verde", () => {
    expect(wrangler).toMatch(/"STRIPE_HOLD_ENABLED":\s*"false"/);
    expect(wrangler).toMatch(/"CART_PAYMENTS_ENABLED":\s*"false"/);
  });
});
