// REQ-11105: PRUEBA_COBRO_ON encendida (PO, 5-12-2026: cargó PRUEBA_COBRO_TOKEN en Cloudflare y GitHub).
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const wrangler = readFileSync("wrangler.jsonc", "utf8");

describe("REQ-11105: prueba de cobro en modo pruebas habilitada", () => {
  it("REQ-11105: PRUEBA_COBRO_ON vale \"true\" en wrangler.jsonc", () => {
    expect(wrangler).toMatch(/"PRUEBA_COBRO_ON":\s*"true"/);
  });
  // La aserción «cobro real apagado» quedó REEMPLAZADA por REQ-11129 (PO, 5-12-2026: encender en real); su estado lo cuida
  // src/payments/flag-stripe-hold-on.test.ts.
});
