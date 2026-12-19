// REQ-11177: AGENTE_CLIENTES_ON encendida (orden del PO del 10-12-2026: «esto lo debe atender mila, nada se lo impide»).
// npx vitest run src/agente/clientes-on.test.ts
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

import { expandirWrangler } from "@/site/lib/banderas";
describe("REQ-11177: consulta de reservas del titular encendida", () => {
  it("REQ-11177: AGENTE_CLIENTES_ON es \"true\" en wrangler.jsonc", () => {
    expect(expandirWrangler(readFileSync("wrangler.jsonc", "utf8"))).toMatch(/"AGENTE_CLIENTES_ON": "true",/);
  });
});
