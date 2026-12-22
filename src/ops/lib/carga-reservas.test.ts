import { describe, expect, it } from "vitest";
import { cuadrarReservas, cuadrarTangol, type ResultadoReserva } from "./carga-reservas";

const ok = (ref: string, pago: boolean): ResultadoReserva => ({ status: 200, ref, conPago: pago, ms: 900 });

describe("REQ-11533: cuadre de reservas y cobros tras la carga en staging", () => {
  it("REQ-11533: todo cuadra: cada reserva confirmada está en la base y cada una de pago tiene un solo enlace de pago", () => {
    const r = cuadrarReservas([ok("A", true), ok("B", false)], { reservasProveedor: ["A", "B"], anuladas: [], pagosProveedor: ["A"] }, ["A", "B"]);
    expect(r).toEqual({ problemas: [], confirmadas: 2, rechazadas: 0, errores: 0 });
  });

  it("REQ-11533: una reserva que el proveedor hizo y no quedó en la base ni se anuló es un problema (reserva huérfana)", () => {
    const r = cuadrarReservas([ok("A", false)], { reservasProveedor: ["A", "X"], anuladas: [], pagosProveedor: [] }, ["A"]);
    expect(r.problemas).toEqual(["reserva huérfana en el proveedor: X"]);
  });

  it("REQ-11533: confirmada al cliente pero ausente de la base es un problema; anulada y avisada no lo es", () => {
    const r = cuadrarReservas([ok("A", false), { status: 503, ref: null, conPago: false, ms: 1 }], { reservasProveedor: ["A", "B"], anuladas: ["B"], pagosProveedor: [] }, []);
    expect(r.problemas).toEqual(["confirmada al cliente sin registro en la base: A"]);
    expect(r.errores).toBe(1);
  });

  it("REQ-11533: dos enlaces de pago para la misma reserva es un problema (cobro doble posible)", () => {
    const r = cuadrarReservas([ok("A", true)], { reservasProveedor: ["A"], anuladas: [], pagosProveedor: ["A", "A"] }, ["A"]);
    expect(r.problemas).toEqual(["más de un enlace de pago: A"]);
  });

  it("REQ-11533: los 4xx son rechazos de validación, no errores", () => {
    expect(cuadrarReservas([{ status: 409, ref: null, conPago: false, ms: 5 }], { reservasProveedor: [], anuladas: [], pagosProveedor: [] }, [])).toMatchObject({ rechazadas: 1, errores: 0, problemas: [] });
  });
});

describe("cuadre de la carga de Tangol (retención → webhook → MakeBooking → captura)", () => {
  const fila = (p: Partial<Parameters<typeof cuadrarTangol>[2][number]> = {}) => ({ paymentId: "pay_1", ref: "SOL-1", paymentIntent: "pi_1", paymentStatus: "paid", bookingStatus: "CONFIRMED", ...p });
  const compra = (p = {}) => ({ paymentId: "pay_1", abandono: false, ...p });

  it("REQ-11652: pagó, Tangol confirmó una vez y se capturó una vez: sin problemas", () => {
    const c = cuadrarTangol([compra()], { makeBooking: { "SOL-1": 1 }, capturas: ["pi_1"] }, [fila()]);
    expect(c.problemas).toEqual([]);
    expect(c.capturadas).toBe(1);
  });

  it("REQ-11652: dos MakeBooking para la misma solicitud o dos capturas del mismo pago son problema", () => {
    const c = cuadrarTangol([compra()], { makeBooking: { "SOL-1": 2 }, capturas: ["pi_1", "pi_1"] }, [fila()]);
    expect(c.problemas).toEqual(["MakeBooking repetido: SOL-1 (2)", "captura repetida: pi_1"]);
  });

  it("REQ-11652: pagó y no quedó reservada ni en revisión; o abandonó y sí se reservó: problema", () => {
    const c = cuadrarTangol(
      [compra(), compra({ paymentId: "pay_2", abandono: true })],
      { makeBooking: { "SOL-2": 1 }, capturas: [] },
      [fila({ paymentStatus: "held", bookingStatus: null }), fila({ paymentId: "pay_2", ref: "SOL-2", paymentIntent: "pi_2", paymentStatus: "expired", bookingStatus: null })],
    );
    expect(c.problemas).toEqual(["pagó sin reserva confirmada ni en revisión: SOL-1 (held)", "reserva en Tangol sin pago: SOL-2"]);
  });

  it("REQ-11652: confirmada sin captura, captura sin reserva y en revisión que no se cobra", () => {
    const c = cuadrarTangol(
      [compra(), compra({ paymentId: "pay_3" })],
      { makeBooking: { "SOL-1": 1, "SOL-3": 1 }, capturas: ["pi_3"] },
      [fila({ paymentStatus: "held" }), fila({ paymentId: "pay_3", ref: "SOL-3", paymentIntent: "pi_3", bookingStatus: "PENDING_REVIEW" })],
    );
    expect(c.problemas).toEqual(["confirmada en Tangol sin captura: SOL-1", "captura sin reserva confirmada: SOL-3"]);
    expect(c.enRevision).toBe(1);
  });

  it("REQ-11652: confirmada en Tangol con la captura fallida (CONFIRM_FAILED) es cobro manual avisado al PO, no un problema", () => {
    const c = cuadrarTangol([compra()], { makeBooking: { "SOL-1": 1 }, capturas: [] }, [fila({ paymentStatus: "held", bookingStatus: "CONFIRM_FAILED" })]);
    expect(c.problemas).toEqual([]);
    expect(c.cobroManual).toBe(1);
  });
});
