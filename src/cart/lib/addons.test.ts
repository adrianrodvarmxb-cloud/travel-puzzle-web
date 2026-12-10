import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { cartFlags } from "./flags";
import { SIN_SERVICIOS_ADICIONALES } from "./notice";

// REQ-11178: el carrito «Arma tu viaje» no ofrece servicios adicionales; si el cliente quiere agregar otro
// servicio o producto, la página le pide pagar primero la reserva actual.
describe("REQ-11178: carrito sin servicios adicionales", () => {
  it("REQ-11178: la bandera de servicios adicionales está apagada por defecto", () => {
    expect(cartFlags({}).addons).toBe(false);
    expect(cartFlags({ CART_ADDONS_ENABLED: "true" }).addons).toBe(true);
    expect(cartFlags({ CART_ADDONS_ENABLED: "1" }).addons).toBe(false);
  });

  it("REQ-11178: el aviso dice que no hay servicios adicionales y pide pagar primero", () => {
    expect(SIN_SERVICIOS_ADICIONALES).toContain("no ofrece servicios adicionales");
    expect(SIN_SERVICIOS_ADICIONALES).toContain("primero paga esta reserva");
  });

  it("REQ-11178: la página muestra el aviso en lugar del carrusel cuando la bandera está apagada", () => {
    const s = readFileSync("src/app/arma-tu-viaje/page.tsx", "utf8");
    expect(s).toContain("SIN_SERVICIOS_ADICIONALES");
    expect(s).toMatch(/flags\.addons\s*\?\s*\(/);
  });
});
