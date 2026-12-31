import { describe, it, expect } from "vitest";
import { leerExtras, extrasDeCheckout } from "./extras";
import { leerCanasta, cuerpoCheckout } from "./flujo";

// Forma de `extra_fields` de la documentación de GET /basket y POST /checkout (api.travelzee.com/docs); valores inventados.
const CRUDO = [
  { id: 15, title: "Transfer In", inputs: [
    { name: "Airport", type: "select", options: [{ name: "London Train Station", supplement: 0 }, { name: "London Gatwick Airport", supplement: 35 }] },
    { name: "Date", type: "string", options: [] },
    { name: "Flight number", type: "string", options: [] },
  ] },
  { id: "roto" },
];
const valores = { "Transfer In": { Airport: "London Gatwick Airport", Date: "2027-07-21", "Flight number": "IB4052" } };
const titular = { name: "Ana", surname: "Paz", email: "a@x.mx", phone: "+52 55" };
const canasta = (requeridos: string[]) =>
  leerCanasta({ status: "successful", data: { id: 9, items: [{ basket_element_id: 4, pax: [{ name: "single", amount: 1, pax_included: 1 }], pax_information_required: requeridos, extra_fields: CRUDO }] } })!;

describe("REQ-12457: traslados, datos de vuelo y referencia en la reserva", () => {
  it("REQ-12457: lee los campos y descarta el que viene roto", () => {
    expect(leerExtras(CRUDO)).toHaveLength(1);
    expect(leerExtras(undefined)).toEqual([]);
  });
  it("REQ-12457: arma el checkout con los mismos nombres, la fecha DD/MM/AAAA y suma el suplemento", () => {
    expect(extrasDeCheckout(4, leerExtras(CRUDO), valores)).toEqual({
      suplemento: 35,
      extra_fields: [{ basket_element_id: 4, title: "Transfer In", inputs: [
        { name: "Airport", value: "London Gatwick Airport" }, { name: "Date", value: "21/07/2027" }, { name: "Flight number", value: "IB4052" },
      ] }],
    });
  });
  it("REQ-12457: un dato que falta o una opción que no existe no se manda", () => {
    expect(() => extrasDeCheckout(4, leerExtras(CRUDO), {})).toThrow(/Transfer In/);
    expect(() => extrasDeCheckout(4, leerExtras(CRUDO), { "Transfer In": { ...valores["Transfer In"], Airport: "Otro" } })).toThrow(/Airport/);
  });
  it("REQ-12457: el checkout lleva nuestra referencia, los extras y los datos del pasajero que pide la actividad", () => {
    const c = canasta(["name", "surname", "title", "date_of_birth"]);
    const pax = { name: "Ana", surname: "Paz", title: "Ms" as const, date_of_birth: "1990-01-01" };
    const cuerpo = cuerpoCheckout(c, titular, [pax], { referencia: "TP-1", valores });
    expect(cuerpo).toMatchObject({ basket_id: 9, agent_reference: "TP-1", pax: [{ basket_element_id: 4, band: "single", date_of_birth: "1990-01-01" }] });
    expect(cuerpo.extra_fields).toHaveLength(1);
    expect(() => cuerpoCheckout(c, titular, [{ name: "Ana", surname: "Paz", title: "Ms" }], { valores })).toThrow(/date_of_birth/);
  });
});
