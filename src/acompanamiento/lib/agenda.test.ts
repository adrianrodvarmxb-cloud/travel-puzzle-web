import { describe, it, expect } from "vitest";
import { correosDeViaje } from "./agenda";

const BA = "America/Argentina/Buenos_Aires";
const base = { fecha: "2026-12-20", hora: "10:00", zona: BA, duracionMin: 180, recordatorios: true };

describe("REQ-11356: recordatorios de reservas con API (mismo criterio que FREETOUR)", () => {
  it("REQ-11356: 40 h antes toca el de 48 h; la mañana del tour (7:00 locales) toca el del día", () => {
    // 10:00 BA = 13:00 UTC del 20; 40 h antes = 21:00 UTC del 18.
    expect(correosDeViaje(base, new Date("2026-12-18T21:00:00Z"))).toEqual(["reminder48"]);
    // 7:00 BA = 10:00 UTC del 20.
    expect(correosDeViaje(base, new Date("2026-12-20T10:05:00Z"))).toEqual(["dayOf"]);
  });
  it("REQ-11356: sin reserva confirmada con el operador no hay recordatorios", () => {
    expect(correosDeViaje({ ...base, recordatorios: false }, new Date("2026-12-18T21:00:00Z"))).toEqual([]);
  });
  it("REQ-11356: sin zona, solo el de 48 h (nunca «la mañana del tour» a ciegas)", () => {
    expect(correosDeViaje({ ...base, zona: null }, new Date("2026-12-18T21:00:00Z"))).toEqual(["reminder48"]);
    expect(correosDeViaje({ ...base, zona: null }, new Date("2026-12-20T09:00:00Z"))).toEqual([]);
  });
  it("REQ-11356: sin hora (Big Bus, día completo), el de 48 h entre 48 y 24 h antes de las 00:00", () => {
    expect(correosDeViaje({ ...base, hora: null }, new Date("2026-12-18T12:00:00Z"))).toEqual(["reminder48"]);
    expect(correosDeViaje({ ...base, hora: null }, new Date("2026-12-19T12:00:00Z"))).toEqual([]);
  });
});

describe("REQ-11359: correo post-tour de viajes con API y bajo solicitud", () => {
  it("REQ-11359: 1 h después de terminar (13:00 UTC + 3 h + 1 h) toca la reseña, también sin recordatorios", () => {
    expect(correosDeViaje({ ...base, recordatorios: false }, new Date("2026-12-20T17:10:00Z"))).toEqual(["review"]);
    expect(correosDeViaje(base, new Date("2026-12-20T16:30:00Z"))).toEqual([]);
  });
  it("REQ-11359: sin zona la reseña espera 14 h más (nunca durante el tour)", () => {
    const sinZona = { ...base, zona: null };
    expect(correosDeViaje(sinZona, new Date("2026-12-20T17:10:00Z"))).toEqual([]);
    expect(correosDeViaje(sinZona, new Date("2026-12-21T04:10:00Z"))).toEqual(["review"]);
  });
  it("REQ-11359: viaje de varios días: la reseña sale el día siguiente al último día a partir de las 15:00 UTC", () => {
    const v = { fecha: "2026-12-10", fechaFin: "2026-12-14", hora: null, zona: null, duracionMin: null, recordatorios: false };
    expect(correosDeViaje(v, new Date("2026-12-15T14:00:00Z"))).toEqual([]);
    expect(correosDeViaje(v, new Date("2026-12-15T15:30:00Z"))).toEqual(["review"]);
    expect(correosDeViaje(v, new Date("2026-12-18T15:30:00Z"))).toEqual([]);
  });
});

describe("REQ-11863: la reseña de un circuito sale al terminar", () => {
  const v = { fecha: "2027-03-01", fechaFin: null, hora: null, zona: null, duracionMin: null, recordatorios: true, dias: 8 };
  it("REQ-11863: 8 días: nada de reseña al día 2; sí al día siguiente del último", () => {
    expect(correosDeViaje(v, new Date("2027-03-02T18:00:00Z"))).not.toContain("review");
    expect(correosDeViaje(v, new Date("2027-03-09T18:00:00Z"))).toContain("review");
    expect(correosDeViaje({ ...v, hora: "09:00" }, new Date("2027-03-02T18:00:00Z"))).not.toContain("review");
  });
  it("REQ-11863: el recordatorio de 48 h no cambia", () => {
    expect(correosDeViaje(v, new Date("2027-02-27T12:00:00Z"))).toContain("reminder48");
  });
});
