// REQ-10964: reglas puras del cobro con retención de un tour de Tangol (ola 8, PR 4). npx vitest run src/booking/lib/tangol-purchase.test.ts
import { describe, expect, it } from "vitest";
import type { TangolDetailsInput } from "./tangol-details";
import { payCurrency, priceChanged, seenTotal, tangolRequestRow, travellersNote } from "./tangol-purchase";

const input: TangolDetailsInput = {
  slug: "tour-ejemplo",
  date: "2026-12-02",
  option: "A",
  people: { adults: 1, children: 1, infants: 0 },
  holder: { firstName: "Ana", lastName: "Pérez", email: "ana@example.com", phone: "+52 55 1234 5678" },
  travellers: [
    { kind: "adult", firstName: "Ana", lastName: "Pérez", age: null },
    { kind: "child", firstName: "Luis", lastName: "Pérez", age: 8 },
  ],
  hotel: "Hotel Centro",
  comments: "Llegamos tarde",
  language: "es",
  guardian: true, // REQ-11410
};

describe("REQ-10964: el total que vio el cliente frente al re-cotizado (G10 = A)", () => {
  it("REQ-10964: el total del formulario se lee como número con dos decimales; lo ilegible es null", () => {
    expect(seenTotal("150")).toBe(150);
    expect(seenTotal("150.50")).toBe(150.5);
    expect(seenTotal("abc")).toBeNull();
    expect(seenTotal("")).toBeNull();
    expect(seenTotal(undefined)).toBeNull();
    expect(seenTotal("-1")).toBeNull();
  });

  it("REQ-10964: cambia si difiere en más de un centavo o si el cliente no mandó total (nunca se cobra a ciegas)", () => {
    expect(priceChanged(150, 150)).toBe(false);
    expect(priceChanged(150.004, 150)).toBe(false);
    expect(priceChanged(150, 151)).toBe(true);
    expect(priceChanged(null, 150)).toBe(true);
  });
});

describe("REQ-10964: moneda del cobro (G2 = B: Tangol en USD, el cobro en MXN lo convierte `chargeAmount`)", () => {
  it("REQ-10964: solo USD, MXN y EUR son monedas que Stripe cobra aquí; otra cosa, null", () => {
    expect(payCurrency("USD")).toBe("USD");
    expect(payCurrency("mxn")).toBe("MXN");
    expect(payCurrency("ARS")).toBeNull();
    expect(payCurrency(null)).toBeNull();
  });
});

describe("REQ-10964: la fila de `TripRequest` (G11 = A: sin tabla nueva)", () => {
  const row = tangolRequestRow({
    input,
    tour: { id: "tour_1", slug: "tour-ejemplo", title: "Minitrekking", externalId: 2490, ages: { childFrom: 3, childTo: 11 } },
    option: { code: "A", name: "Salida de mañana · Con traslado", startTime: "08:00" },
    quote: { total: 150, currency: "USD" },
    id: "req_1",
    ref: "SOL-20261130-AB12",
    at: new Date("2026-11-30T18:00:00Z"),
  });

  it("REQ-10964: es una reserva (la retención solo aplica a `kind` «reserva») con el total público en USD como estimado", () => {
    expect(row).toMatchObject({ id: "req_1", ref: "SOL-20261130-AB12", tripId: "tour_1", tripCode: "tour-ejemplo", tripTitle: "Minitrekking", kind: "reserva", status: "new", estimate: 150, currency: "USD" });
  });

  it("REQ-10964: fecha, horario, opción, personas, edades de los niños, titular, hotel, comentarios e idioma van en sus columnas", () => {
    expect(row).toMatchObject({ date: "2026-12-02", time: "08:00", serviceType: "group", optionId: "A", optionName: "Salida de mañana · Con traslado", adults: 1, children: 1, infants: 0, childAges: [8], firstName: "Ana", lastName: "Pérez", email: "ana@example.com", phone: "+52 55 1234 5678", hotel: "Hotel Centro", comments: "Llegamos tarde", language: "es", consent: true });
  });

  it("REQ-10964: los viajeros con nombre (G8 = B) quedan en las notas, legibles, y se dice que es Tangol por API", () => {
    expect(row.notes).toContain("Tangol");
    expect(row.notes).toContain("Ana Pérez (adulto)");
    expect(row.notes).toContain("Luis Pérez (niño, 8 años)");
    expect(travellersNote(input.travellers)).toBe("Viajeros: Ana Pérez (adulto); Luis Pérez (niño, 8 años)");
  });

  it("REQ-10964: nunca va un neto, comisión ni margen en la fila", () => {
    const texto = JSON.stringify(row).toLowerCase();
    expect(texto).not.toContain("neto");
    expect(texto).not.toContain("comisi");
    expect(texto).not.toContain("utilidad");
  });
});

describe("REQ-11410: la confirmación del tutor se guarda con la reserva", () => {
  const base = { tour: { id: "tour_1", slug: "tour-ejemplo", title: "Minitrekking", externalId: 2490, ages: { childFrom: 3, childTo: 11 } }, option: { code: "A", name: "Salida", startTime: "08:00" }, quote: { total: 150, currency: "USD" as const }, id: "req_1", ref: "SOL-1", at: new Date("2026-11-30T18:00:00Z") };
  it("REQ-11410: con un menor, la fila lleva el texto exacto, el idioma, el canal «reservar» y la hora", () => {
    const row = tangolRequestRow({ input, ...base });
    expect(row.minorGuardian).toEqual({ v: 1, confirmed: true, at: "2026-11-30T18:00:00.000Z", lang: "es", channel: "reservar", text: "Confirmo que soy padre, madre o tutor del menor, o que tengo su autorización, y que lo acompañará un adulto." });
  });
  it("REQ-11410: sin menores, la fila no lleva la columna (queda NULL)", () => {
    const soloAdulto = { ...input, people: { adults: 1, children: 0, infants: 0 }, travellers: [input.travellers[0]], guardian: false };
    expect("minorGuardian" in tangolRequestRow({ input: soloAdulto, ...base })).toBe(false);
  });
});
