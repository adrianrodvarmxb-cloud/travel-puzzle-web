import { describe, it, expect } from "vitest";
import { fechaLimitePago } from "./pago-limite";

const limite = (salida: string, reservada: string, diasAntes = 35) => fechaLimitePago({ salida, reservada: new Date(reservada), diasAntes })?.toISOString() ?? null;

describe("REQ-12459: fecha límite para pagarle al proveedor una reserva confirmada", () => {
  it("REQ-12459: 35 días antes de la salida", () => {
    expect(limite("2027-07-21", "2027-01-10T15:00:00Z")).toBe("2027-06-16T00:00:00.000Z");
  });
  it("REQ-12459: si se reserva con menos de 35 días (o justo ahí), 24 h desde la reserva", () => {
    expect(limite("2027-07-21", "2027-07-01T15:00:00Z")).toBe("2027-07-02T15:00:00.000Z");
    expect(limite("2027-07-21", "2027-06-16T15:00:00Z")).toBe("2027-06-17T15:00:00.000Z");
  });
  it("REQ-12459: con una fecha mal escrita no se inventa un límite", () => {
    expect(limite("21/07/2027", "2027-01-10T15:00:00Z")).toBeNull();
  });
});
