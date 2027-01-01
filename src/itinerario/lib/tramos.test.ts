import { describe, expect, it } from "vitest";
import { faltan, fotoDeCiudad, tramos } from "./tramos";
import type { Dia, PiezaVista } from "./view";

const dia = (fecha: string, ciudad: string | null): Dia => ({ fecha, piezas: [{ ciudad } as PiezaVista] });

describe("itinerario premium: tramos por ciudad", () => {
  it("REQ-12530: junta los días seguidos de la misma ciudad y los numera desde el primero", () => {
    const t = tramos([dia("2027-01-04", "Seúl"), dia("2027-01-05", null), dia("2027-01-07", "Tokio"), dia("2027-01-09", "Seúl")], "2027-01-04");
    expect(t.map((x) => [x.ciudad, x.desde, x.hasta, x.dias.length])).toEqual([["Seúl", 1, 2, 2], ["Tokio", 4, 4, 1], ["Seúl", 6, 6, 1]]);
  });
  it("REQ-12530 REQ-12501: la cuenta regresiva solo sale antes de empezar", () => {
    const d = [dia("2027-01-12", "Tokio")];
    expect(faltan(d, "2027-01-01")).toBe(11);
    expect(faltan(d, "2027-01-12")).toBeNull();
    expect(faltan([], "2027-01-01")).toBeNull();
  });
  it("REQ-12530: la portada usa la foto del sitio de la ciudad, en español o en inglés", () => {
    expect(fotoDeCiudad("Tokio")).toBe("/home/hero/tokio.webp");
    expect(fotoDeCiudad("Cancún")).toBe("/home/hero/cancun.webp");
    expect(fotoDeCiudad("Aguas Calientes")).toBe("/home/hero/machu-picchu.webp");
    expect(fotoDeCiudad("Lima")).toBeNull();
    expect(fotoDeCiudad(null)).toBeNull();
  });
});
