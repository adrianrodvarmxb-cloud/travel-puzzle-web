import { describe, expect, it } from "vitest";
import { normalizeProviderTitle } from "./title-normalize";

describe("REQ-10995 (pedido de ficha D1): título del proveedor sin reescribir", () => {
  it("REQ-10995: un título en Mayúsculas Por Palabra baja los conectores y recupera tildes conocidas", () => {
    expect(normalizeProviderTitle("Navegacion Canal Beagle E Isla De Los Lobos")).toBe("Navegación Canal Beagle e Isla de los Lobos");
    expect(normalizeProviderTitle("Excursion Al Glaciar Perito Moreno Con Navegacion")).toBe("Excursión al Glaciar Perito Moreno con Navegación");
    expect(normalizeProviderTitle("City Tour Panoramico Por La Ciudad")).toBe("City Tour Panorámico por la Ciudad");
  });

  it("REQ-10995: un título ya bien escrito no cambia; tampoco un nombre propio ni una sigla", () => {
    expect(normalizeProviderTitle("Excursión a la Isla de los Lobos")).toBe("Excursión a la Isla de los Lobos");
    expect(normalizeProviderTitle("Glaciar Perito Moreno")).toBe("Glaciar Perito Moreno");
    expect(normalizeProviderTitle("Tour VIP El Calafate")).toBe("Tour VIP El Calafate");
    expect(normalizeProviderTitle("El Chaltén: Trekking Laguna de los Tres")).toBe("El Chaltén: Trekking Laguna de los Tres");
  });

  it("REQ-10995: el primer conector se queda en mayúscula y las tildes solo se agregan a palabras sin tilde", () => {
    expect(normalizeProviderTitle("De Ushuaia A Tolhuin Por La Ruta 3")).toBe("De Ushuaia a Tolhuin por la Ruta 3");
    expect(normalizeProviderTitle("Día Completo En Isla Martillo")).toBe("Día Completo en Isla Martillo");
    expect(normalizeProviderTitle("")).toBe("");
  });
});
