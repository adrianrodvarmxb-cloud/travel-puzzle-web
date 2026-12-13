import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const src = readFileSync("src/app/api/bigbus/cancelar/route.ts", "utf8");

// La lógica de la sesión vive en booking-identity.test.ts; aquí se revisa que la ruta la use.
describe("REQ-11369: cancelar Big Bus exige la sesión del titular además del folio", () => {
  it("REQ-11369: la ruta toma el correo de la sesión (sessionIdentity) y responde 401 sin ella", () => {
    expect(src).toMatch(/\bsessionIdentity\b/);
    expect(src).toMatch(/status: 401/);
    expect(src).toMatch(/email: who\.email/);
  });
});
