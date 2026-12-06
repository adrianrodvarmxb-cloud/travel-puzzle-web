import { describe, expect, it } from "vitest";
import { ownTripPlace, tripCityMatch, tripPlaceMatch } from "./catalog";

// REQ-11132 (PO, 6-12-2026: «Ciudad más cercana»): un viaje cuyo lugar no tiene página en /destinos entra en la ciudad
// más cercana que sí la tiene. Regla del dominio (REQ-10709): vale para todo proveedor que use el cruce de REQ-1606.
const cities = [
  { id: 1, slug: "lima", iso2: "PE", translations: { es: "Lima", en: "Lima" } },
  { id: 2, slug: "cusco", iso2: "PE", translations: { es: "Cusco", en: "Cusco" } },
  { id: 3, slug: "chiclayo", iso2: "PE", translations: { es: "Chiclayo", en: "Chiclayo" } },
] as unknown as Parameters<typeof ownTripPlace>[1];

describe("REQ-11132: viajes sin ciudad en /destinos van a la ciudad más cercana", () => {
  it("REQ-11132: El Callao entra en Lima", () => {
    expect(ownTripPlace({ slug: "nado-con-lobos", countries: ["PE"], cities: ["Callao"] }, cities)).toEqual({ countrySlug: "pe", citySlug: "lima", slug: "nado-con-lobos" });
    expect(ownTripPlace({ slug: "nado-con-lobos", countries: ["PE"], cities: ["El Callao"] }, cities)?.citySlug).toBe("lima");
  });

  it("REQ-11132: Ollantaytambo (Valle Sagrado) entra en Cusco", () => {
    expect(ownTripPlace({ slug: "mapi-ollanta", countries: ["PE"], cities: ["Ollantaytambo"] }, cities)?.citySlug).toBe("cusco");
    expect(ownTripPlace({ slug: "mapi-ollanta", countries: ["PE"], cities: ["Valle Sagrado"] }, cities)?.citySlug).toBe("cusco");
  });

  it("REQ-11132: el cruce literal (proveedores y cobertura de agencias, REQ-3375/3402) no usa la ciudad cercana", () => {
    expect(tripCityMatch({ countries: ["PE"], cities: ["Chachapoyas"] }, "PE", { es: "Chiclayo" })).toBe(0);
    expect(tripCityMatch({ countries: ["PE"], cities: ["Callao"] }, "PE", { es: "Lima" })).toBe(0);
  });

  it("REQ-11132: Kuélap (Chachapoyas) entra en Chiclayo (PO, 6-12-2026)", () => {
    expect(ownTripPlace({ slug: "kuelap", countries: ["PE"], cities: ["Chachapoyas"] }, cities)?.citySlug).toBe("chiclayo");
    expect(ownTripPlace({ slug: "kuelap", countries: ["PE"], cities: ["Kuélap"] }, cities)?.citySlug).toBe("chiclayo");
  });

  it("REQ-11132: la ciudad cercana cuenta como coincidencia débil (1), nunca como exacta", () => {
    expect(tripPlaceMatch({ countries: ["PE"], cities: ["Callao"] }, "PE", { es: "Lima" })).toBe(1);
    expect(tripPlaceMatch({ countries: ["PE"], cities: ["Lima"] }, "PE", { es: "Lima" })).toBe(2);
  });

  it("REQ-11132: solo dentro del mismo país, y lo que no está en la lista sigue sin ciudad", () => {
    expect(tripPlaceMatch({ countries: ["CL"], cities: ["Callao"] }, "CL", { es: "Lima" })).toBe(0);
    expect(ownTripPlace({ slug: "x", countries: ["PE"], cities: ["Iquitos"] }, cities)).toBeNull();
  });
});
