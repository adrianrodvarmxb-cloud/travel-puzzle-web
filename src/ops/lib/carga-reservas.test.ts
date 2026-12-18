import { describe, expect, it } from "vitest";
import { cuadrarReservas, type ResultadoReserva } from "./carga-reservas";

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
