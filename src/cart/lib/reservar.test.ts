import { describe, expect, it } from "vitest";
import { hrefReservar } from "./reservar";

const l = { date: "2027-01-18", adults: 2, children: 1 };

describe("REQ-12398: enlace «Reservar» del carrito", () => {
  it("REQ-12398: Tangol va a su paso de reserva con fecha y personas", () => {
    expect(hrefReservar("/tours/lago-escondido", { ...l, provider: "tangol" })).toBe("/reservar/lago-escondido?fecha=2027-01-18&adultos=2&ninos=1");
  });
  it("REQ-12398: un viaje de agencia va al formulario de su ficha, con su opción", () => {
    expect(hrefReservar("/viajes/gran-lujo", { ...l, provider: "fantastica-china", optionId: "opt-2" })).toBe("/viajes/gran-lujo?fecha=2027-01-18&adultos=2&ninos=1&opcion=opt-2#solicitar");
  });
});
