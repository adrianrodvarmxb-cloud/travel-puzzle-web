import { describe, expect, it } from "vitest";
import { tarjetaMasNueva } from "./tarjeta-guardada";

describe("REQ-11701: tarjeta guardada para el botón de un toque (PR 2 de 4)", () => {
  it("REQ-11701: de las tarjetas guardadas (permiso «always») toma la más nueva; sin tarjetas = null", () => {
    expect(tarjetaMasNueva({ data: [
      { created: 1, card: { brand: "visa", last4: "1111" }, allow_redisplay: "always" },
      { created: 3, card: { brand: "mastercard", last4: "4444" }, allow_redisplay: "always" },
      { created: 5, card: { brand: "amex", last4: "0005" }, allow_redisplay: "unspecified" },
      { created: 9, card: { brand: "visa", last4: "12" }, allow_redisplay: "always" },
    ] })).toEqual({ marca: "mastercard", ultimos4: "4444" });
    expect(tarjetaMasNueva({ data: [] })).toBeNull();
    expect(tarjetaMasNueva({ error: "x" })).toBeNull();
  });
});
