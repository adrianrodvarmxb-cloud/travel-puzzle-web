import { describe, expect, it } from "vitest";
import { basicAuth, cuerpoCanasta, cuerpoCheckout, elegirTarifa, leerCanasta, leerReserva, tokenDeLogin } from "./flujo";
import { CANASTA_EJEMPLO, TARIFAS_EJEMPLO } from "./fixtures";

describe("Eurowelcome (Travelzee)", () => {
  it("REQ-11562: login con Basic usuario:contraseña en base64 y lee el token", () => {
    expect(basicAuth("ana", "s3cr:to")).toBe(`Basic ${btoa("ana:s3cr:to")}`);
    expect(tokenDeLogin({ status: "successful", data: { token: "t.k.n", type: 3 } })).toBe("t.k.n");
    expect(tokenDeLogin({ status: "error", message: "bad" })).toBeNull();
  });

  it("REQ-11562: elige la primera salida con lugares desde la fecha pedida", () => {
    expect(elegirTarifa(TARIFAS_EJEMPLO, "2024-05-20")).toMatchObject({ date: "2024-05-26", hour: null, bandas: ["single", "double", "twin"] });
    expect(elegirTarifa(TARIFAS_EJEMPLO, "2024-06-01")).toBeNull();
    expect(elegirTarifa({ status: "error" }, "2024-01-01")).toBeNull();
  });

  it("REQ-11562: la canasta lleva todas las bandas, aunque vayan en 0", () => {
    expect(cuerpoCanasta({ activity: "a-b", date: "2024-05-26", hour: null, bandas: ["single", "double", "twin"], banda: "double", cantidad: 1 })).toEqual({
      basket_id: null,
      services: { activity: "a-b", date: "2024-05-26", hour: null, pax: { single: 0, double: 1, twin: 0 } },
    });
  });

  it("REQ-11562: lee la canasta y arma el checkout con un pasajero por lugar (doble = 2)", () => {
    const c = leerCanasta(CANASTA_EJEMPLO);
    expect(c).toMatchObject({ id: 1, creditSuitable: true, tieneExtras: false });
    const body = cuerpoCheckout(c!, { name: "Ana", surname: "Pérez", email: "a@b.mx", phone: "+52 55 0000 0000" }, [
      { name: "Ana", surname: "Pérez", title: "Ms" },
      { name: "Luis", surname: "Gómez", title: "Mr" },
    ]);
    expect(body.basket_id).toBe(1);
    expect(body.pax).toEqual([
      { basket_element_id: 1, band: "double", name: "Ana", surname: "Pérez", title: "Ms" },
      { basket_element_id: 1, band: "double", name: "Luis", surname: "Gómez", title: "Mr" },
    ]);
    expect(() => cuerpoCheckout(c!, { name: "A", surname: "B", email: "a@b.mx", phone: "1" }, [{ name: "A", surname: "B", title: "Ms" }])).toThrow();
  });

  it("REQ-11562: estado de la reserva: 1 confirmada, 0 por confirmar, 5 cancelada", () => {
    expect(leerReserva({ status: "successful", data: { booking_id: 9, status: 1 } })).toEqual({ id: 9, estado: "confirmada" });
    expect(leerReserva({ status: "successful", data: { booking_id: 9, status: 0 } })).toEqual({ id: 9, estado: "por_confirmar" });
    expect(leerReserva({ status: "successful", data: { booking_id: 9, status: 5 } })).toEqual({ id: 9, estado: "cancelada" });
    expect(leerReserva({ status: "error", message: "x" })).toBeNull();
  });
});
