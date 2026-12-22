import { describe, expect, it } from "vitest";
import { eligeSlot, slotCopy, slotHref } from "./calendar-slot";

const a = { id: 1, language: "en", date: "2027-03-28 09:40:00" };
const b = { id: 2, language: "es", date: "2027-03-28 14:00:00" };

describe("REQ-11788: el calendario se reserva con un botón «Reservar»", () => {
  it("REQ-11788: con varios horarios no se elige ninguno por el viajero; con uno solo, ese", () => {
    expect(eligeSlot([a, b], null)).toBeNull();
    expect(eligeSlot([b], null)).toBe(b);
    expect(eligeSlot([], null)).toBeNull();
  });
  it("REQ-11788: respeta lo elegido y lo suelta si ese horario no es del día a la vista", () => {
    expect(eligeSlot([a, b], 2)).toBe(b);
    expect(eligeSlot([a, b], 9)).toBeNull();
  });
  it("REQ-11788: la liga lleva a la reserva con idioma, fecha, hora y tour, como hasta ahora", () => {
    expect(slotHref(b, { date: "2027-03-28", time: "2:00 PM", tourId: "cl1" })).toBe("/events/2?language=es&date=2027-03-28&time=2%3A00%20PM&tour=cl1");
  });
  it("REQ-11788: textos en los 6 idiomas; otro idioma cae al inglés", () => {
    expect(slotCopy("es")).toEqual({ cta: "Lo quiero", sigue: "Eliges personas y datos en el siguiente paso.", falta: "Elige un horario para continuar." });
    for (const l of ["en", "pt", "fr", "de", "it"]) expect(slotCopy(l).falta).not.toBe(slotCopy("es").falta);
    expect(slotCopy("xx")).toEqual(slotCopy("en"));
  });
});
