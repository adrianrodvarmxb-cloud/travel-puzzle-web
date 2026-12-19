// REQ-11105 (REEMPLAZADO por REQ-11229): PRUEBA_COBRO_ON estuvo encendida del 5-12 al 11-12-2026 para la prueba de cobro.
// REQ-11229: la prueba de cobro cerró en verde el 10-12-2026; el PO eligió apagarla (11-12-2026, «Sí, apágalo»).
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

import { expandirWrangler } from "@/site/lib/banderas";
const wrangler = expandirWrangler(readFileSync("wrangler.jsonc", "utf8"));

describe("REQ-11229: prueba de cobro apagada en producción", () => {
  it("REQ-11229: PRUEBA_COBRO_ON vale \"false\" en wrangler.jsonc (la ruta interna responde 404)", () => {
    expect(wrangler).toMatch(/"PRUEBA_COBRO_ON":\s*"false"/);
  });
  // La aserción «cobro real apagado» quedó REEMPLAZADA por REQ-11129 (PO, 5-12-2026: encender en real); su estado lo cuida
  // src/payments/flag-stripe-hold-on.test.ts.
});
