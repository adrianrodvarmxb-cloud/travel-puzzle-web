import { describe, expect, it } from "vitest";
import { rutaDisponibilidadTraslado, serviciosTraslado, pedidoReservaTraslado, resultadoReservaTraslado, resultadoCancelacionTraslado } from "./traslados";
import { TRA_DISPONIBILIDAD_EJEMPLO, TRA_RESERVA_EJEMPLO } from "./fixtures-traslados";

describe("REQ-11699: flujo de certificación de la Transfers API de Hotelbeds", () => {
  it("REQ-11699: arma la ruta de disponibilidad de ida (sin regreso) y de ida y vuelta", () => {
    expect(rutaDisponibilidadTraslado({ desde: { tipo: "ATLAS", codigo: "5643" }, hasta: { tipo: "IATA", codigo: "CIA" }, ida: "2027-02-10T12:15:00", adultos: 2 }))
      .toBe("/availability/en/from/ATLAS/5643/to/IATA/CIA/2027-02-10T12:15:00/2/0/0");
    expect(rutaDisponibilidadTraslado({ desde: { tipo: "ATLAS", codigo: "57" }, hasta: { tipo: "PORT", codigo: "277" }, ida: "2027-02-10T12:15:00", regreso: "2027-02-15T20:00:00", adultos: 2, ninos: 1 }))
      .toBe("/availability/en/from/ATLAS/57/to/PORT/277/2027-02-10T12:15:00/2027-02-15T20:00:00/2/1/0");
    expect(() => rutaDisponibilidadTraslado({ desde: { tipo: "ATLAS", codigo: "57/../x" }, hasta: { tipo: "IATA", codigo: "BCN" }, ida: "2027-02-10T12:15:00", adultos: 2 })).toThrow();
    expect(() => rutaDisponibilidadTraslado({ desde: { tipo: "ATLAS", codigo: "57" }, hasta: { tipo: "IATA", codigo: "BCN" }, ida: "2027-02-10", adultos: 2 })).toThrow();
    expect(() => rutaDisponibilidadTraslado({ desde: { tipo: "ATLAS", codigo: "57" }, hasta: { tipo: "IATA", codigo: "BCN" }, ida: "2027-02-10T12:15:00", adultos: 0 })).toThrow();
  });

  it("REQ-11699: de la disponibilidad salen servicio, sentido, si hay que confirmar la hora de recogida y los extras; lo que no cuadra = []", () => {
    expect(serviciosTraslado(TRA_DISPONIBILIDAD_EJEMPLO)).toEqual([{ rateKey: TRA_DISPONIBILIDAD_EJEMPLO.services[0].rateKey, direccion: "ARRIVAL", tipo: "SHARED", revisarHoraRecogida: true, extras: 1 }]);
    expect(serviciosTraslado({ nada: 1 })).toEqual([]);
  });

  it("REQ-11699: la reserva lleva un traslado por sentido y el dato del vuelo, tren o crucero según la terminal", () => {
    const r = pedidoReservaTraslado({ rateKeys: ["a", "b"], terminal: "IATA", direccion: "ARRIVAL", codigoTransporte: "XR1234", clientReference: "TPTRA1" });
    expect(r.transfers).toHaveLength(2);
    expect(r.transfers[0].transferDetails).toEqual([{ type: "FLIGHT", direction: "ARRIVAL", code: "XR1234" }]);
    expect(pedidoReservaTraslado({ rateKeys: ["a"], terminal: "STATION", direccion: "DEPARTURE", codigoTransporte: "AVE123", clientReference: "TPTRA1" }).transfers[0].transferDetails[0].type).toBe("TRAIN");
    expect(pedidoReservaTraslado({ rateKeys: ["a"], terminal: "PORT", direccion: "DEPARTURE", codigoTransporte: "MSC1", clientReference: "TPTRA1", naviera: "MSC" }).transfers[0].transferDetails[0]).toEqual({ type: "CRUISE", direction: "DEPARTURE", code: "MSC1", companyName: "MSC" });
    expect(r.holder.phone).toMatch(/^\+\d{8,15}$/);
    expect(() => pedidoReservaTraslado({ rateKeys: ["a"], terminal: "IATA", direccion: "ARRIVAL", codigoTransporte: "XR12345678", clientReference: "TPTRA1" })).toThrow();
    expect(() => pedidoReservaTraslado({ rateKeys: [], terminal: "IATA", direccion: "ARRIVAL", codigoTransporte: "XR1", clientReference: "TPTRA1" })).toThrow();
  });

  it("REQ-11699: lee la reserva confirmada y la cancelación (simulada o real) con su cargo", () => {
    expect(resultadoReservaTraslado(TRA_RESERVA_EJEMPLO)).toEqual({ kind: "confirmed", reference: "102-20100194" });
    expect(resultadoReservaTraslado({ error: { code: "INVALID" } })).toEqual({ kind: "error", code: "INVALID" });
    const can = { bookings: [{ reference: "102-20100194", status: "CANCELLED", totalAmount: 0, currency: "EUR" }] };
    expect(resultadoCancelacionTraslado(can, true)).toEqual({ kind: "simulated", reference: "102-20100194", cargo: 0, currency: "EUR" });
    expect(resultadoCancelacionTraslado(can, false).kind).toBe("cancelled");
    expect(resultadoCancelacionTraslado(TRA_RESERVA_EJEMPLO, false)).toEqual({ kind: "error", code: "status_CONFIRMED" });
  });
});
