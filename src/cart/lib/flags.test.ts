import { describe, expect, it } from "vitest";
import { cartFlags, pagoVisible } from "./flags";

describe("Banderas de Arma tu viaje", () => {
  it("REQ-104: todo apagado salvo \"true\" exacto (la ruta responde 404)", () => {
    expect(cartFlags({})).toEqual({ enabled: false, payments: false, checkout: false, visa: false, etias: false });
    expect(cartFlags({ ARMA_TU_VIAJE_ENABLED: "TRUE", CART_PAYMENTS_ENABLED: "1" }).enabled).toBe(false);
    expect(cartFlags({ ARMA_TU_VIAJE_ENABLED: "true", CART_PAYMENTS_ENABLED: "true", VISA_ENABLED: "true", ETIAS_ENABLED: "true", CART_CHECKOUT_ON: "true" }))
      .toEqual({ enabled: true, payments: true, checkout: true, visa: true, etias: true });
  });
  it("REQ-11701: CART_CHECKOUT_ON = \"preview\" solo enseña la pantalla en versiones sin tráfico y nunca autoriza un cobro", () => {
    const env = { CART_CHECKOUT_ON: "preview" };
    expect(cartFlags(env).checkout).toBe(false);
    expect(pagoVisible(env, "pr-1700-travel-puzzle-web.adrianrodvarmxb.workers.dev")).toBe(true);
    expect(pagoVisible(env, "travelpuzzle.com.mx")).toBe(false);
    expect(pagoVisible({ CART_CHECKOUT_ON: "true" }, "travelpuzzle.com.mx")).toBe(true);
    expect(pagoVisible({}, "localhost")).toBe(false);
  });
});

import { cartAddOn } from "./flags";
describe("CART_ADD_ENABLED con preview (REQ-11163)", () => {
  it("REQ-11163: «true» en todos lados, «preview» solo en versiones sin tráfico, lo demás apagado", () => {
    expect(cartAddOn({ CART_ADD_ENABLED: "true" }, "www.travelpuzzle.com.mx")).toBe(true);
    expect(cartAddOn({ CART_ADD_ENABLED: "preview" }, "pr-1114-travel-puzzle-web.adrianrodvarmxb.workers.dev")).toBe(true);
    expect(cartAddOn({ CART_ADD_ENABLED: "preview" }, "www.travelpuzzle.com.mx")).toBe(false);
    expect(cartAddOn({ CART_ADD_ENABLED: "preview" }, null)).toBe(false);
    expect(cartAddOn({ CART_ADD_ENABLED: "false" }, "localhost")).toBe(false);
    expect(cartAddOn({}, "localhost")).toBe(false);
  });
});
