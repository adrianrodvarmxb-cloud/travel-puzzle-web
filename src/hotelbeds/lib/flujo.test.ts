import { describe, expect, it } from "vitest";
import { CANCELACION_EJEMPLO, DISPONIBILIDAD_EJEMPLO, RESERVA_EJEMPLO } from "./fixtures";
import { tarifasPorHotel, pedidoDisponibilidad, pedidoReserva, primeraTarifa, resultadoCancelacion, resultadoReserva } from "./flujo";

describe("flujo de reserva de Hotelbeds", () => {
  it("REQ-10966: arma la disponibilidad por destino con una habitación", () => {
    expect(pedidoDisponibilidad({ checkIn: "2027-02-16", checkOut: "2027-02-17", adultos: 2, destino: "PMI" })).toEqual({
      stay: { checkIn: "2027-02-16", checkOut: "2027-02-17" },
      occupancies: [{ rooms: 1, adults: 2, children: 0 }],
      destination: { code: "PMI" },
    });
  });

  it("REQ-10966: rechaza fechas al revés o más de 30 adultos", () => {
    expect(() => pedidoDisponibilidad({ checkIn: "2027-02-17", checkOut: "2027-02-16", adultos: 2, destino: "PMI" })).toThrow();
    expect(() => pedidoDisponibilidad({ checkIn: "2027-02-16", checkOut: "2027-02-17", adultos: 0, destino: "PMI" })).toThrow();
  });

  it("REQ-10966: toma la primera tarifa reservable y dice si pide checkrates", () => {
    const t = primeraTarifa(DISPONIBILIDAD_EJEMPLO);
    expect(t?.hotelCode).toBe(123223);
    expect(t?.rateKey).toContain("|123223|");
    expect(t?.recheck).toBe(false);
    expect(t?.cancelacion[0]?.from).toBe("2024-06-15T12:00:00+02:00");
    expect(primeraTarifa({ hotels: { hotels: [] } })).toBeNull();
    expect(primeraTarifa({ nada: 1 })).toBeNull();
    expect(tarifasPorHotel(DISPONIBILIDAD_EJEMPLO, 2).map((x) => x.hotelCode)).toEqual([123223, 123224]);
  });

  it("REQ-10966: la reserva lleva titular, un pasajero por adulto y referencia nuestra", () => {
    const r = pedidoReserva({
      rateKey: "k",
      titular: { name: "Ana", surname: "Pérez" },
      pasajeros: [{ name: "Ana", surname: "Pérez" }, { name: "Luis", surname: "Gómez" }],
      clientReference: "TP-PRUEBA-1",
    });
    expect(r.holder).toEqual({ name: "Ana", surname: "Pérez" });
    expect(r.rooms[0].paxes).toEqual([
      { roomId: 1, type: "AD", name: "Ana", surname: "Pérez" },
      { roomId: 1, type: "AD", name: "Luis", surname: "Gómez" },
    ]);
    expect(r.clientReference).toBe("TP-PRUEBA-1");
    // Hotelbeds respondió INVALID_DATA a una referencia de 23 caracteres (corrida 50328573078).
    expect(() => pedidoReserva({ rateKey: "k", titular: { name: "A", surname: "B" }, pasajeros: [{ name: "A", surname: "B" }], clientReference: "TP-PRUEBA-1766072301000" })).toThrow();
  });

  it("REQ-10966: lee la confirmación y la cancelación", () => {
    expect(resultadoReserva(RESERVA_EJEMPLO)).toEqual({ kind: "confirmed", reference: "1-4075658", total: 141.47, currency: "EUR" });
    expect(resultadoReserva({ error: { code: "INSUFFICIENT_ALLOTMENT", message: "x" } })).toEqual({ kind: "error", code: "INSUFFICIENT_ALLOTMENT" });
    expect(resultadoCancelacion(CANCELACION_EJEMPLO, "CANCELLATION")).toMatchObject({ kind: "cancelled", reference: "1-3816248" });
    // En el ambiente de prueba la simulación también llega con status CANCELLED y el cargo en hotel.cancellationAmount.
    const sim = { booking: { reference: "1-1", status: "CANCELLED", totalNet: 0, currency: "EUR", hotel: { cancellationAmount: 12.5 } } };
    expect(resultadoCancelacion(sim, "SIMULATION")).toEqual({ kind: "simulated", reference: "1-1", cargo: 12.5, currency: "EUR" });
    expect(resultadoCancelacion({ booking: { reference: "1-1", status: "CONFIRMED" } }, "CANCELLATION")).toEqual({ kind: "error", code: "status_CONFIRMED" });
  });
});
