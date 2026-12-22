// REQ-11143: viajeros de Tangol guardados de forma estructurada en `notes` (línea de máquina) para MakeBooking (ola 8, PR 4c-ii). npx vitest run src/booking/lib/tangol-travellers.test.ts
import { describe, expect, it } from "vitest";
import type { TangolTraveller } from "./tangol-details";
import { TRAVELLERS_TAG, parseTravellersLine, travellersMachineLine } from "./tangol-travellers";
import { tangolRequestRow } from "./tangol-purchase";

const viajeros: TangolTraveller[] = [
  { kind: "adult", firstName: "Ana María", lastName: "Pérez López", age: null },
  { kind: "child", firstName: "Luis", lastName: "De la Cruz", age: 8 },
  { kind: "infant", firstName: "Sofía", lastName: "Pérez", age: null },
];

describe("REQ-11143: viajeros estructurados para MakeBooking", () => {
  it("REQ-11143: la línea de máquina conserva nombre y apellido por separado aunque tengan espacios", () => {
    const linea = travellersMachineLine(viajeros);
    expect(linea.startsWith(TRAVELLERS_TAG)).toBe(true);
    expect(linea).not.toContain("\n");
    expect(parseTravellersLine(`Reserva de Tangol por API.\n${linea}`)).toEqual(viajeros);
  });

  it("REQ-11143: nombres con corchetes, comillas o acentos ida y vuelta sin pérdida", () => {
    const raros: TangolTraveller[] = [{ kind: "adult", firstName: 'Jo "J" ]', lastName: "Ñúñez\\x", age: null }];
    expect(parseTravellersLine(travellersMachineLine(raros))).toEqual(raros);
  });

  it("REQ-11143: sin línea, con JSON roto o con datos inválidos devuelve null (el equipo reserva a mano)", () => {
    expect(parseTravellersLine("")).toBeNull();
    expect(parseTravellersLine("Viajeros: Ana Pérez (adulto)")).toBeNull();
    expect(parseTravellersLine(`${TRAVELLERS_TAG} {no es json`)).toBeNull();
    expect(parseTravellersLine(`${TRAVELLERS_TAG} []`)).toBeNull();
    expect(parseTravellersLine(`${TRAVELLERS_TAG} [{"k":"alien","f":"A","l":"B","a":null}]`)).toBeNull();
    expect(parseTravellersLine(`${TRAVELLERS_TAG} [{"k":"adult","f":"","l":"B","a":null}]`)).toBeNull();
    expect(parseTravellersLine(`${TRAVELLERS_TAG} [{"k":"child","f":"A","l":"B","a":-3}]`)).toBeNull();
  });

  it("REQ-11143: la fila de TripRequest guarda la línea legible y la de máquina", () => {
    const row = tangolRequestRow({
      input: {
        slug: "t", date: "2026-12-10", option: "A", people: { adults: 1, children: 1, infants: 1 },
        holder: { firstName: "Ana María", lastName: "Pérez López", email: "a@example.com", phone: "+52 55 1234 5678" },
        travellers: viajeros, hotel: "", comments: "", language: "es", guardian: true,
      },
      tour: { id: "x", slug: "t", title: "T", externalId: 1, ages: null },
      option: { code: "A", name: "A", startTime: null },
      quote: { total: 10, currency: "USD" },
      id: "id", ref: "ref", at: new Date("2026-12-10T00:00:00Z"),
    });
    const notes = String(row.notes);
    expect(notes).toContain("Ana María Pérez López (adulto)");
    expect(parseTravellersLine(notes)).toEqual(viajeros);
  });
});

describe("REQ-11769: la fecha de nacimiento viaja en la línea de viajeros", () => {
  it("REQ-11769: ida y vuelta con fecha; una nota anterior sin fecha se sigue leyendo", () => {
    const v = [{ kind: "adult" as const, firstName: "Ana", lastName: "Pérez", age: null, birthDate: "1988-03-04" }];
    expect(parseTravellersLine(travellersMachineLine(v))).toEqual(v);
    expect(parseTravellersLine('[viajeros-v1] [{"k":"adult","f":"Ana","l":"Pérez","a":null}]')).toEqual([{ kind: "adult", firstName: "Ana", lastName: "Pérez", age: null }]);
  });
});
