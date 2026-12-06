import { describe, it, expect } from "vitest";
import { esCiudadDeRelleno, nombreDeRelleno } from "./placeholder-city";

describe("REQ-11052: ciudades de relleno", () => {
  it("REQ-11052: «Ciudad 1234» (o sin nombres) es relleno; un nombre real, aunque sea en un idioma, no", () => {
    expect(nombreDeRelleno(1234)).toBe("Ciudad 1234");
    expect(esCiudadDeRelleno(1234, { es: "Ciudad 1234", en: "Ciudad 1234" })).toBe(true);
    expect(esCiudadDeRelleno(1234, null)).toBe(true);
    expect(esCiudadDeRelleno(1234, {})).toBe(true);
    expect(esCiudadDeRelleno(1234, { es: "Ciudad 1234", en: "Muscat" })).toBe(false);
    expect(esCiudadDeRelleno(3209, { es: "Moscatel", en: "Muscat" })).toBe(false);
  });
});
