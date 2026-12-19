// REQ-11130: CART_PAYMENTS_ENABLED encendida en real (PO, 5-12-2026 ~23:55 CDMX, en vivo: «Hazlo ya todo en real y prende»),
// después de REQ-11129 (STRIPE_HOLD_ENABLED) publicado con humo verde.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

import { expandirWrangler } from "@/site/lib/banderas";
const wrangler = expandirWrangler(readFileSync("wrangler.jsonc", "utf8"));

describe("REQ-11130: cobros del carrito encendidos en real", () => {
  it("REQ-11130: CART_PAYMENTS_ENABLED vale \"true\" y la retención (REQ-11129) sigue encendida", () => {
    expect(wrangler).toMatch(/"CART_PAYMENTS_ENABLED":\s*"true"/);
    expect(wrangler).toMatch(/"STRIPE_HOLD_ENABLED":\s*"true"/);
  });
});
