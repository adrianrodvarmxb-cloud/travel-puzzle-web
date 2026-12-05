import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";

const read = (p: string) => readFileSync(p, "utf8");

// REQ-11075: la regla vale para todos los proveedores: cada entrada de reserva en línea pasa por la sesión
// (servidor) y cada formulario pide entrar antes de los datos (cliente). La lógica está en booking-identity.test.ts.
describe("REQ-11075: cuenta obligatoria cableada en todas las reservas en línea", () => {
  it("REQ-11075: FREETOUR, Big Bus, viajes de agencia y Tangol toman el correo de la sesión", () => {
    for (const f of ["src/app/api/freetour/booking/route.ts", "src/app/api/bigbus/compra/route.ts", "src/app/api/viajes/solicitud/route.ts", "src/booking/tangol-purchase-route.ts"])
      expect(read(f), f).toMatch(/\bsessionIdentity\b/);
  });
  it("REQ-11075: los cuatro formularios muestran «Entra para reservar» sin sesión", () => {
    for (const f of ["src/components/events/EventBookingForm.tsx", "src/components/trips/BigBusBuyBox.tsx", "src/components/trips/TripRequestForm.tsx", "src/components/reserva/TangolDetails.tsx"])
      expect(read(f), f).toMatch(/<LoginToBook\b/);
  });
  it("REQ-11075: la regla está encendida en el Worker y en los builds que llevan cuentas", () => {
    expect(read("wrangler.jsonc")).toMatch(/"BOOKING_LOGIN_REQUIRED": "true"/);
    for (const f of readdirSync(".github/workflows")) {
      const s = read(`.github/workflows/${f}`);
      if (/NEXT_PUBLIC_ACCOUNTS_ENABLED: "true"/.test(s)) expect(s, f).toMatch(/NEXT_PUBLIC_BOOKING_LOGIN_REQUIRED: "true"/);
    }
  });
  it("REQ-11075: la entrada ya no dice que no se necesita cuenta para reservar", () => {
    expect(read("src/app/mi-cuenta/entrar/page.tsx")).not.toMatch(/No necesitas cuenta para reservar/);
  });
});
