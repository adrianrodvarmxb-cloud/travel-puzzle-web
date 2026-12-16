import { describe, expect, it } from "vitest";
import { captureBefore, datosDeViaje, inicioTour, pedidoDeViaje, type ViajeSolicitado } from "./viaje";

const v: ViajeSolicitado = { ref: "SOL-20261211-ABCD", tripTitle: "Rajastán 8 días", optionName: "Privado", date: "2027-03-10", endDate: "2027-03-17", time: "9:05",
  adults: 2, children: 1, infants: 1, firstName: "Ana", lastName: "Pérez", hotel: " Hotel Taj " };

describe("de la solicitud del cliente a lo que se pide al proveedor (REQ-11263)", () => {
  it("REQ-11263: viaje, fecha, hora, personas y solo los datos que dio el cliente (sin correo ni teléfono)", () => {
    expect(datosDeViaje(v)).toEqual({ ref: "SOL-20261211-ABCD", viaje: "Rajastán 8 días · Privado", fecha: "2027-03-10", hora: "09:05", personas: 4, puntoEncuentro: null,
      datos: { nombres: "Ana Pérez", fechas: "2027-03-10 – 2027-03-17", recogida: "Hotel Taj" },
      desglose: { adultos: 2, menores: 1, edades: [], infantes: 1 }, opcion: "Privado", comentarios: null }); // REQ-11370
    expect(pedidoDeViaje({ ...v, time: "" })).toEqual({ fecha: "2027-03-10", hora: null, personas: 4, puntoEncuentro: null });
  });
  it("REQ-11263: inicio del tour y capture_before (retención + 7 días)", () => {
    expect(inicioTour(v)).toBe("2027-03-10T09:05:00.000Z");
    expect(inicioTour({ date: "pronto", time: "" })).toBeNull();
    expect(captureBefore("2026-12-11T12:00:00.000Z")).toBe("2026-12-18T12:00:00.000Z");
  });
});
