import { describe, it, expect } from "vitest";
import { entradaReservaExtime, extimeBookingUuid, type SolicitudExtime } from "./reserva-input";
import { tarifasDeShowTour } from "./compra";
import { SHOW_TOUR_107_NEW_BOOKING } from "./fixtures";
import mapa from "../data/extime-tcms.json";

const tarifas = tarifasDeShowTour({ error: "OK", tour: { new_booking: SHOW_TOUR_107_NEW_BOOKING } });
const sol: SolicitudExtime = {
  ref: "SOL-ABC", kind: "reserva", tripId: "ext-vam", date: "2027-05-01", time: "08:00", adults: 2, children: 1, infants: 0,
  firstName: "Ana", lastName: "Ruiz", email: "ana@example.com", phone: "+52 55 1234 5678", notes: "",
};

describe("reserva de Extime tras la retención: datos de entrada", () => {
  it("REQ-11174: arma tour, fecha, hora y tarifas por categoría de edad (Show Tour real del canal 3930)", () => {
    expect(entradaReservaExtime(sol, tarifas, mapa)).toEqual({
      tourId: 174, date: "2027-05-01", startTime: "08:00", rates: { r1: 2, r2: 1 }, totalCustomers: 3, agentRef: "SOL-ABC",
      lead: { firstname: "Ana", surname: "Ruiz", email: "ana@example.com", telMobile: "+52 55 1234 5678" },
    });
    expect(entradaReservaExtime({ ...sol, time: "", infants: 1 }, tarifas, mapa)).toMatchObject({ startTime: undefined, rates: { r1: 2, r2: 1, r3: 1 }, totalCustomers: 4 });
  });

  it("REQ-11174: no inventa: otra agencia, sin tarifa de esa edad, fecha mala o sin personas → null", () => {
    expect(entradaReservaExtime({ ...sol, tripId: "bbt-lon" }, tarifas, mapa)).toBeNull();
    expect(entradaReservaExtime({ ...sol, kind: "personalizado" }, tarifas, mapa)).toBeNull();
    expect(entradaReservaExtime({ ...sol, date: "1/5/2027" }, tarifas, mapa)).toBeNull();
    expect(entradaReservaExtime({ ...sol, adults: 0, children: 0 }, tarifas, mapa)).toBeNull();
    expect(entradaReservaExtime(sol, tarifas.filter((t) => t.agecat !== "c"), mapa)).toBeNull();
    // dos tarifas de adulto: no se adivina cuál
    expect(entradaReservaExtime(sol, [...tarifas, { ...tarifas[0], rateId: "r9" }], mapa)).toBeNull();
  });

  it("REQ-11174: un solo intento por solicitud (marca única en OctoBooking)", () => {
    expect(extimeBookingUuid("SOL-ABC")).toBe("extime-tourcms:SOL-ABC");
  });
});
