import { describe, expect, it } from "vitest";
import {
  pedidoDisponibilidadActividades, actividadesConTarifa, pedidoDetalleActividad, tarifaDeDetalle,
  pedidoReservaActividad, resultadoReservaActividad, resultadoCancelacionActividad,
} from "./actividades";
import { ACT_DISPONIBILIDAD_EJEMPLO, ACT_DETALLE_EJEMPLO, ACT_RESERVA_EJEMPLO } from "./fixtures-actividades";

const PAX = [{ age: 30 }, { age: 30 }, { age: 17 }, { age: 1 }]; // mezcla que pide la certificación: 2 adultos y niños de 1 y 17

describe("REQ-11698: flujo de certificación de la Activities API de Hotelbeds", () => {
  it("REQ-11698: arma la búsqueda por destino con fechas, edades y página de 100", () => {
    expect(pedidoDisponibilidadActividades({ destino: "BCN", desde: "2027-02-10", hasta: "2027-02-12", edades: [30, 30] })).toEqual({
      filters: [{ searchFilterItems: [{ type: "destination", value: "BCN" }] }],
      from: "2027-02-10", to: "2027-02-12", paxes: [{ age: 30 }, { age: 30 }], language: "en",
      pagination: { itemsPerPage: 100, page: 1 }, order: "DEFAULT",
    });
    expect(() => pedidoDisponibilidadActividades({ destino: "BCN", desde: "2027-02-12", hasta: "2027-02-10", edades: [30] })).toThrow();
    expect(() => pedidoDisponibilidadActividades({ destino: "BCN", desde: "2027-02-10", hasta: "2027-02-10", edades: [] })).toThrow();
    expect(() => pedidoDisponibilidadActividades({ destino: "bcn;", desde: "2027-02-10", hasta: "2027-02-10", edades: [30] })).toThrow();
  });

  it("REQ-11698: de la disponibilidad salen los códigos de actividad con tarifa; lo que no cuadra = []", () => {
    expect(actividadesConTarifa(ACT_DISPONIBILIDAD_EJEMPLO)).toEqual(["E-E10-PF2SHOW"]);
    expect(actividadesConTarifa({ activities: [{ code: "X", modalities: [] }] })).toEqual([]);
    expect(actividadesConTarifa({ nada: true })).toEqual([]);
  });

  it("REQ-11698: el detalle pide el código con las mismas edades; de su respuesta sale la tarifa vigente, la sesión y las preguntas", () => {
    expect(pedidoDetalleActividad({ code: "E-E10-PF2SHOW", desde: "2027-02-10", hasta: "2027-02-10", edades: [30, 30] }))
      .toEqual({ code: "E-E10-PF2SHOW", from: "2027-02-10", to: "2027-02-10", language: "en", paxes: [{ age: 30 }, { age: 30 }] });
    expect(tarifaDeDetalle(ACT_DETALLE_EJEMPLO)).toEqual({
      code: "E-E10-A1AANO0485", modalidad: "QUESTIONS", rateKey: "dtl-ratekey-1", fecha: "2027-02-10", sesion: "MORNING", preguntas: ["HOTEL"],
    });
    expect(tarifaDeDetalle({ activity: { code: "X", modalities: [] } })).toBeNull();
  });

  it("REQ-11698: la reserva manda adultos antes que niños, contesta cada pregunta y la sesión solo si hay", () => {
    const t = tarifaDeDetalle(ACT_DETALLE_EJEMPLO)!;
    const r = pedidoReservaActividad({ tarifa: t, edades: [17, 30, 1, 30], clientReference: "TPACT1", respuestas: { HOTEL: "Hotel de prueba" } });
    expect(r.activities[0].paxes.map((p) => [p.type, p.age])).toEqual([["ADULT", 30], ["ADULT", 30], ["CHILD", 17], ["CHILD", 1]]);
    expect(r.activities[0].answers).toEqual([{ question: { code: "HOTEL" }, answer: "Hotel de prueba" }]);
    expect(r.activities[0].session).toBe("MORNING");
    expect(r.holder.telephones[0]).toMatch(/^\+\d{8,15}$/);
    expect(() => pedidoReservaActividad({ tarifa: t, edades: [30], clientReference: "TPACT1", respuestas: {} })).toThrow(/HOTEL/);
    expect(() => pedidoReservaActividad({ tarifa: t, edades: [30], clientReference: "x".repeat(21), respuestas: { HOTEL: "h" } })).toThrow();
    const sinSesion = pedidoReservaActividad({ tarifa: { ...t, sesion: null, preguntas: [] }, edades: [30], clientReference: "TPACT1", respuestas: {} });
    expect("session" in sinSesion.activities[0]).toBe(false);
  });

  it("REQ-11698: lee la reserva confirmada con su referencia y si trae vale del proveedor", () => {
    expect(resultadoReservaActividad(ACT_RESERVA_EJEMPLO)).toEqual({ kind: "confirmed", reference: "102-6112608", valeDelProveedor: true });
    expect(resultadoReservaActividad({ booking: { reference: "1", status: "PRECONFIRMED" } })).toEqual({ kind: "error", code: "status_PRECONFIRMED" });
    expect(resultadoReservaActividad({ error: { code: "INVALID_DATA" } })).toEqual({ kind: "error", code: "INVALID_DATA" });
  });

  it("REQ-11698: la cancelación toma el tipo del flag pedido y lee el cargo", () => {
    const resp = { booking: { reference: "102-6112608", status: "CANCELLED", total: 0, currency: "EUR" } };
    expect(resultadoCancelacionActividad(resp, "SIMULATION")).toEqual({ kind: "simulated", reference: "102-6112608", cargo: 0, currency: "EUR" });
    expect(resultadoCancelacionActividad(resp, "CANCELLATION").kind).toBe("cancelled");
    expect(resultadoCancelacionActividad({ booking: { reference: "1", status: "CONFIRMED" } }, "CANCELLATION")).toEqual({ kind: "error", code: "status_CONFIRMED" });
  });

  it("REQ-11698: la simulación real (ambiente de prueba, run 50652588788) no viene CANCELLED: el cargo es cancelValuationAmount", () => {
    // Campos tal como respondió Hotelbeds el 20-12-2026 (sin netos ni datos del titular).
    const sim = { booking: { reference: "102-21691756", status: "CONFIRMED", currency: "EUR", pendingAmount: 0, cancelValuationAmount: 12.5, total: 80, totalNet: 70, activities: [] } };
    expect(resultadoCancelacionActividad(sim, "SIMULATION")).toEqual({ kind: "simulated", reference: "102-21691756", cargo: 12.5, currency: "EUR" });
    expect(resultadoCancelacionActividad({ booking: { ...sim.booking, status: "CANCELLED", cancelValuationAmount: 0 } }, "CANCELLATION"))
      .toEqual({ kind: "cancelled", reference: "102-21691756", cargo: 0, currency: "EUR" });
  });

  it("REQ-11698: la mezcla de edades de la certificación es válida", () => {
    expect(pedidoDisponibilidadActividades({ destino: "BCN", desde: "2027-02-10", hasta: "2027-02-10", edades: PAX.map((p) => p.age) }).paxes).toEqual(PAX);
  });
});
