import { describe, expect, it } from "vitest";
import {
  modoDeSesion,
  solicitudDePrueba,
  esSolicitudDePrueba,
  puedeReembolsar,
  pruebaCobroHabilitada,
  PRUEBA_TP,
  muestraDiezPesos,
  hayElegirDivisa,
  reembolsoVivoPermitido,
} from "./prueba-cobro";

const now = new Date("2026-12-05T08:00:00Z");

describe("REQ-11081: prueba automática de cobro en modo de pruebas de Stripe (lógica pura)", () => {
  it("REQ-11081: distingue sesión de prueba, en vivo y desconocida por el prefijo", () => {
    expect(modoDeSesion("cs_test_a1B2c3")).toBe("test");
    expect(modoDeSesion("https://checkout.stripe.com/c/pay/cs_test_a1B2c3#x")).toBe("test");
    expect(modoDeSesion("cs_live_a1B2c3")).toBe("live");
    expect(modoDeSesion("https://checkout.stripe.com/c/pay/cs_live_a1B2c3")).toBe("live");
    expect(modoDeSesion("")).toBe("desconocido");
    expect(modoDeSesion("pi_123")).toBe("desconocido");
  });

  it("REQ-11081: la solicitud «Prueba TP» es personalizada, con fechas futuras, correo del equipo y marca de prueba", () => {
    const s = solicitudDePrueba({ tripId: "trip_1", email: "info@travelpuzzle.com.mx", now });
    expect(s.kind).toBe("personalizado");
    expect(s.firstName).toBe(PRUEBA_TP.firstName);
    expect(s.lastName).toBe(PRUEBA_TP.lastName);
    expect(s.email).toBe("info@travelpuzzle.com.mx");
    expect(s.comments).toContain(PRUEBA_TP.marca);
    expect(s.consent).toBe(true);
    expect(s.website).toBe("");
    if (s.kind !== "personalizado") throw new Error("tipo");
    expect(s.startDate > "2026-12-05").toBe(true);
    expect(s.startDate <= s.endDate).toBe(true);
    expect(s.adults).toBe(2);
  });

  it("REQ-11081: solo se reconoce como de prueba la solicitud con el nombre y la marca; nunca una de un cliente", () => {
    expect(esSolicitudDePrueba({ firstName: PRUEBA_TP.firstName, lastName: PRUEBA_TP.lastName, comments: `x ${PRUEBA_TP.marca} y` })).toBe(true);
    expect(esSolicitudDePrueba({ firstName: "Prueba TP", lastName: "Pérez", comments: PRUEBA_TP.marca })).toBe(false);
    expect(esSolicitudDePrueba({ firstName: PRUEBA_TP.firstName, lastName: PRUEBA_TP.lastName, comments: "quiero viajar" })).toBe(false);
    expect(esSolicitudDePrueba({ firstName: "Ana", lastName: "López", comments: PRUEBA_TP.marca })).toBe(false);
  });

  it("REQ-11081: solo se reembolsa un pago pagado, de una sesión de prueba, con intento de pago y de una solicitud de prueba", () => {
    const req = { firstName: PRUEBA_TP.firstName, lastName: PRUEBA_TP.lastName, comments: PRUEBA_TP.marca };
    const pago = { status: "paid", stripeSessionId: "cs_test_1", paymentIntent: "pi_1" };
    expect(puedeReembolsar(pago, req)).toEqual({ ok: true });
    expect(puedeReembolsar({ ...pago, stripeSessionId: "cs_live_1" }, req)).toEqual({ ok: false, code: "live" });
    expect(puedeReembolsar({ ...pago, status: "pending" }, req)).toEqual({ ok: false, code: "not_paid" });
    expect(puedeReembolsar({ ...pago, paymentIntent: null }, req)).toEqual({ ok: false, code: "no_intent" });
    expect(puedeReembolsar(pago, { ...req, comments: "" })).toEqual({ ok: false, code: "not_test_request" });
  });

  it("REQ-11081: la ruta solo existe con PRUEBA_COBRO_ON=\"true\" y una llave de al menos 24 caracteres", () => {
    expect(pruebaCobroHabilitada({ PRUEBA_COBRO_ON: "true", PRUEBA_COBRO_TOKEN: "a".repeat(24) })).toBe(true);
    expect(pruebaCobroHabilitada({ PRUEBA_COBRO_ON: "false", PRUEBA_COBRO_TOKEN: "a".repeat(24) })).toBe(false);
    expect(pruebaCobroHabilitada({ PRUEBA_COBRO_ON: "true", PRUEBA_COBRO_TOKEN: "corta" })).toBe(false);
    expect(pruebaCobroHabilitada({ PRUEBA_COBRO_ON: "true" })).toBe(false);
    expect(pruebaCobroHabilitada({})).toBe(false);
  });
});

// REQ-11110: Stripe Adaptive Pricing muestra otra divisa a visitantes de fuera de México (el runner de GitHub está en EE. UU.).
describe("REQ-11110: monto en pesos visible en el Checkout", () => {
  it("REQ-11110: reconoce $10.00, MX$10.00 y 10,00 MXN", () => {
    expect(muestraDiezPesos("Total $10.00")).toBe(true);
    expect(muestraDiezPesos("MX$10.00")).toBe(true);
    expect(muestraDiezPesos("10,00 MXN")).toBe(true);
    expect(muestraDiezPesos("MXN 10.00")).toBe(true);
  });
  it("REQ-11110: la divisa convertida no cuenta como pesos", () => {
    expect(muestraDiezPesos("Elige divisa Anticipo 0,53 US$")).toBe(false);
    expect(muestraDiezPesos("US$10.00")).toBe(false);
    expect(muestraDiezPesos("")).toBe(false);
  });
  it("REQ-11110: detecta el selector de divisa de Stripe", () => {
    expect(hayElegirDivisa("Pagar Elige divisa 0,53 US$")).toBe(true);
    expect(hayElegirDivisa("Choose a currency")).toBe(true);
    expect(hayElegirDivisa("Total $10.00")).toBe(false);
  });
});

// REQ-11120: el PO firmó (5-12-2026, sesión viva) «Pago $10 y reembolsas»: prueba en REAL pagada por él y reembolsada por la ruta.
describe("REQ-11120: reembolso de la prueba en vivo", () => {
  const req = { firstName: PRUEBA_TP.firstName, lastName: PRUEBA_TP.lastName, comments: `${PRUEBA_TP.marca} x` };
  const vivo = { status: "paid", stripeSessionId: "cs_live_abc", paymentIntent: "pi_1" };
  it("REQ-11120: sin permiso en vivo sigue rechazando", () => {
    expect(puedeReembolsar(vivo, req)).toEqual({ ok: false, code: "live" });
    expect(puedeReembolsar(vivo, req, { vivo: false, centavos: 1000 })).toEqual({ ok: false, code: "live" });
  });
  it("REQ-11120: con permiso, solo la solicitud de prueba de hasta $10 MXN", () => {
    expect(puedeReembolsar(vivo, req, { vivo: true, centavos: 1000 })).toEqual({ ok: true });
    expect(puedeReembolsar(vivo, req, { vivo: true, centavos: 1001 })).toEqual({ ok: false, code: "live" });
    expect(puedeReembolsar(vivo, req, { vivo: true })).toEqual({ ok: false, code: "live" });
    expect(puedeReembolsar(vivo, { ...req, firstName: "Ana" }, { vivo: true, centavos: 1000 })).toEqual({ ok: false, code: "not_test_request" });
  });
  it("REQ-11120: la bandera PRUEBA_COBRO_VIVO_ON solo vale con \"true\"", () => {
    expect(reembolsoVivoPermitido({ PRUEBA_COBRO_VIVO_ON: "true" })).toBe(true);
    expect(reembolsoVivoPermitido({ PRUEBA_COBRO_VIVO_ON: "false" })).toBe(false);
    expect(reembolsoVivoPermitido({})).toBe(false);
  });
});
