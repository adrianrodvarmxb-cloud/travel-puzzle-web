import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// REQ-10726: la ficha de Fantástica China dice lo que dice su tarifario 2027-2028.
type Item = { status: string; trip: { titleEs: string; cities: string[]; minPax?: number | null; importantInfo: string; cancellation: { tiers: { daysBefore: number; refundPct: number }[] } } };
const trips = (JSON.parse(readFileSync("imports/fantasticachina-2027.json", "utf8")) as { trips: Item[] }).trips;

describe("REQ-10726 fichas de Fantástica China según su tarifario", () => {
  it("REQ-10726: todos los viajes salen desde 2 pasajeros", () => {
    expect(trips.length).toBe(51);
    expect(trips.filter((t) => t.trip.minPax !== 2)).toEqual([]);
  });
  it("REQ-10726: todos avisan cómo es la habitación triple", () => {
    expect(trips.filter((t) => !t.trip.importantInfo.includes("Habitación triple: es una habitación doble con una cama plegable"))).toEqual([]);
  });
  it("REQ-10726: los que pasan por Beijing avisan del aeropuerto Daxing, y solo esos", () => {
    const conBeijing = trips.filter((t) => t.trip.cities.includes("Beijing") || t.trip.titleEs.includes("Beijing"));
    expect(conBeijing.length).toBeGreaterThan(30);
    expect(conBeijing.filter((t) => !t.trip.importantInfo.includes("Daxing"))).toEqual([]);
    expect(trips.filter((t) => !conBeijing.includes(t) && t.trip.importantInfo.includes("Daxing"))).toEqual([]);
  });
  it("REQ-10726, REQ-11835: Gran Lujo dice «caso por caso» (acuerdo firmado v6, cl. 4.1: sin porcentajes predeterminados), ya no los porcentajes del tarifario", () => {
    const lujo = trips.filter((t) => t.trip.titleEs.includes("Gran Lujo"));
    expect(lujo.length).toBe(9);
    for (const t of lujo) {
      expect(t.trip.importantInfo).toContain("Cancelación: en Gran Lujo el cargo no tiene porcentajes fijos");
      expect(t.trip.importantInfo).not.toMatch(/\d+ % entre \d+ y \d+ días/);
      expect(t.trip.cancellation.tiers.map((x) => [x.daysBefore, x.refundPct])).toEqual([[46, 100], [30, 90], [17, 80], [11, 70], [3, 50], [0, 0]]);
    }
    expect(trips.filter((t) => !lujo.includes(t) && t.trip.importantInfo.includes("en Gran Lujo el cargo"))).toEqual([]);
  });
  it("REQ-10726: la información importante cabe en el campo (3000 caracteres)", () => {
    expect(Math.max(...trips.map((t) => t.trip.importantInfo.length))).toBeLessThan(3000);
  });
  // REQ-11729: tarifario Tour Regular 2027-2028, «paradas técnicas y culturales»; OK del PO 22-12-2026.
  it("REQ-11729: las 35 fichas publicadas de Tour Regular avisan de las paradas en talleres, con los oficios de sus ciudades", () => {
    const regular = trips.filter((t) => t.status === "published" && !t.trip.titleEs.includes("Gran Lujo"));
    expect(regular.length).toBe(35);
    const oficios: [RegExp, RegExp][] = [[/Beijing/, /en Beijing, perlas, cloisonné y medicina tradicional china/], [/Xi’an|X’ian|Xi´an/, /en Xi’an, jade o terracotas/], [/Shanghai|Suzhou/, /en (Shanghai|Suzhou|Shanghai o Suzhou), seda/], [/Hangzhou/, /en Hangzhou, té/]];
    for (const t of regular) {
      const aviso = t.trip.importantInfo.split("\n").filter((l) => l.startsWith("Paradas en talleres:"));
      expect(aviso.length).toBe(1);
      expect(aviso[0]).toContain("de 30 a 40 minutos");
      expect(aviso[0]).toContain("Comprar es opcional.");
      for (const [ciudad, oficio] of oficios) expect([t.trip.titleEs, oficio.test(aviso[0])]).toEqual([t.trip.titleEs, t.trip.cities.some((c) => ciudad.test(c))]);
    }
  });
  it("REQ-11729: Gran Lujo y los borradores no llevan ese aviso", () => {
    const otros = trips.filter((t) => t.status !== "published" || t.trip.titleEs.includes("Gran Lujo"));
    expect(otros.length).toBe(16);
    expect(otros.filter((t) => t.trip.importantInfo.includes("Paradas en talleres"))).toEqual([]);
  });
});
