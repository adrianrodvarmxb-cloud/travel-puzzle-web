import { describe, it, expect } from "vitest";
import { bookingSteps, bookingStepsTexto, isCardHoldEnabled } from "./booking-steps";

describe("REQ-059 'Cómo funciona tu reserva' según lo que existe en producción", () => {
  it("REQ-059: sin Stripe (hoy) dice que no se cobra nada al solicitar y que se paga con enlace al confirmar", () => {
    const s = bookingStepsTexto("es", { cardHold: false });
    expect(s.title).toBe("Cómo funciona tu reserva");
    expect(s.steps[0]).toMatch(/No te cobramos nada/);
    expect(s.steps.join(" ")).toMatch(/enlace de pago seguro/);
    expect(s.steps.join(" ")).not.toMatch(/retenemos/i);
  });
  it("REQ-059: con retención en tarjeta encendida explica retener, cobrar al confirmar o liberar por el mismo medio", () => {
    const s = bookingStepsTexto("es", { cardHold: true });
    expect(s.steps.join(" ")).toMatch(/retenemos/i);
    expect(s.steps.join(" ")).toMatch(/mismo medio/);
  });
  it("REQ-059: 6 idiomas con respaldo en inglés y 4 pasos", () => {
    for (const l of ["es", "en", "pt", "de", "fr", "it", "xx"]) for (const cardHold of [false, true]) expect(bookingStepsTexto(l, { cardHold }).steps).toHaveLength(4);
    expect(bookingStepsTexto("xx", { cardHold: false }).title).toBe("How your booking works");
  });
  it("REQ-059: la bandera STRIPE_HOLD_ENABLED solo se enciende con \"true\"", () => {
    expect(isCardHoldEnabled(undefined)).toBe(false);
    expect(isCardHoldEnabled("true")).toBe(true);
  });
});

describe("REQ-11460 / REQ-11461 (PO, 16 dic 2026): sin «Cómo funciona tu reserva» ni la nota bajo «Solicita tu reserva»", () => {
  it("REQ-11461: la ficha no recibe pasos en ningún idioma, con o sin retención", () => {
    for (const l of ["es", "en", "pt", "de", "fr", "it"]) for (const cardHold of [false, true]) expect(bookingSteps(l, { cardHold }).steps).toEqual([]);
  });
  it("REQ-11460: sin «Solo retenemos el importe; se cobra al confirmar» ni «No te cobramos nada hasta confirmar»", () => {
    for (const cardHold of [false, true]) expect(bookingSteps("es", { cardHold }).formNote).toBe("");
    expect(bookingSteps("es", { cardHold: true }).formTitle).toBe("Solicita tu reserva");
  });
});
