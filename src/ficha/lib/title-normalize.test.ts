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

// REQ-11084 · Homologación (PO, 5-12-2026: «extiéndelo todo, debe quedar totalmente homologado»): la regla D1 vale
// para todos los proveedores salvo FREETOUR, también en viajes de agencia y Big Bus, con casos reales de `imports/`.
import { displayTitle } from "./title-normalize";

describe("REQ-11084: título homologado en todos los proveedores (salvo FREETOUR)", () => {
  it("REQ-11084: títulos reales de agencias ya bien escritos no cambian", () => {
    const reales = [
      "Colombia Tesoros Escondidos: Bogotá, Cartagena y Tayrona",
      "Colombia Auténtica: Bogotá, Café, Medellín y Cartagena",
      "Rajasthan: Delhi, Udaipur, Jodhpur, Jaipur y Agra",
      "Almuerzo en Madame Brasserie, Torre Eiffel",
      "China Gran Lujo: Beijing-Xi'an-Shanghai 8 días",
      "City Tour Cusco: Qoricancha y Sacsayhuamán",
      "Bungee en Action Valley, Cusco",
      "Machu Picchu Full Day desde Cusco",
      "Versalles esencial: medio día guiado desde París",
    ];
    for (const t of reales) expect(displayTitle("ag-dco", t, "es")).toBe(t);
  });
  it("REQ-11084: un título en MAYÚSCULAS (Fantástica China) no se toca: ni conectores en minúscula ni tildes", () => {
    const t = "GRAN TOUR : CHINA EN SU TOTALIDAD (22 días)";
    expect(displayTitle("ag-fch", t, "es")).toBe(t);
  });
  it("REQ-11084: un viaje de agencia en Mayúsculas Por Palabra y sin tildes se normaliza igual que Tangol", () => {
    expect(displayTitle("ag-iwp", "Excursion De Dia Completo A La Peninsula De Paracas", "es")).toBe("Excursión de Día Completo a la Península de Paracas");
    expect(displayTitle("bigbus", "Bus Turistico Hop On Hop Off En Londres", "es")).toBe("Bus Turístico Hop On Hop Off en Londres");
  });
  it("REQ-11084: FREETOUR nunca se normaliza (título real del proveedor) y en otro idioma no se tocan tildes ni conectores", () => {
    expect(displayTitle("freetour", "Free Tour De Madrid En Espanol", "es")).toBe("Free Tour De Madrid En Espanol");
    expect(displayTitle("ag-iwp", "Lima Historic Center And Peru Highlights", "en")).toBe("Lima Historic Center And Peru Highlights");
    expect(displayTitle("tangol", "Navegacion Canal Beagle E Isla De Los Lobos", "es")).toBe("Navegación Canal Beagle e Isla de los Lobos");
  });
});
