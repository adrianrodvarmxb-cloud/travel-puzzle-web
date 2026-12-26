import { describe, expect, it } from "vitest";
import { erroresDeEscritura, revisarViaje } from "./revision-publicacion";

describe("REQ-12399: revisión de textos antes de publicar", () => {
  it.each([
    ["Resto del día libre , almuerzo no incluido.", "espacio antes de un signo"],
    ["Traslado al hotel.Alojamiento.", "falta un espacio"],
    ["Conoceremos un gran número de de pueblos.", "palabra repetida"],
    ["Descubrí los sabores del norte.", "voseo"],
    ["La Montaña Nevada, asi como el lago.", "falta un acento"],
    ["End of the tour at the Louvre Museum", "texto en inglés"],
    ["Aventura única. Parte superior do formulário", "restos de formato"],
    ["¡No te lo pierdas!", "urgencia"],
  ])("REQ-12399: marca «%s» (%s)", (texto, error) => {
    expect(erroresDeEscritura(texto)).toContain(error);
  });
  it.each([
    "Traslado al hotel. Alojamiento en Medellín.Travel y www.gob.mx/inah.",
    "Sube al Pan de Azúcar (2 horas): 9 a 10 USD, desde las 8:00 a. m.",
    "Recorre Beijing-Xi’an-Chengdu ....... 10 días.",
    "Musée de l'Orangerie, Jardin des Tuileries, 75001 Paris",
  ])("REQ-12399: deja pasar «%s»", (texto) => {
    expect(erroresDeEscritura(texto)).toEqual([]);
  });
  it("REQ-12399: dice en qué campo está, incluidos itinerario, punto final y campos en inglés", () => {
    expect(revisarViaje({
      titleEs: "Pekín clásico", titleEn: "Beijing , classic", includes: ["Traslados"],
      itinerary: [{ title: "Día 1", text: "Traslado al hotel.Alojamiento." }], endPoint: "End of the tour at the Louvre Museum",
    })).toEqual(["texto del título en inglés: espacio antes de un signo", "texto del punto final: texto en inglés", "texto del itinerario (día 1): falta un espacio"]);
  });
  it("REQ-12399: un viaje limpio no tiene errores", () => {
    expect(revisarViaje({ titleEs: "Pekín clásico", summaryEs: "Camina por la Ciudad Prohibida.", includes: ["Traslados"] })).toEqual([]);
  });
});

describe("REQ-12399: condiciones del operador en viajes de agencia", () => {
  const condiciones = {
    descriptionEs: "Recorrido con salidas garantizadas desde 2 personas.",
    importantInfo: "Salida garantizada desde 2 viajeros.\nSalidas regulares garantizadas.\nNiños de 2 a 11 años que comparten habitación: 30% de descuento con cama supletoria.",
  };
  it("REQ-12399: «salidas garantizadas» y el descuento de niños pasan si el viaje es de agencia", () => {
    expect(revisarViaje({ ...condiciones, agencyId: "ag-exe" })).toEqual([]);
  });
  it("REQ-12399: en un viaje propio siguen sin pasar", () => {
    expect(revisarViaje(condiciones)).toEqual(["texto de la descripción: inflado", "texto de la información importante: descuento", "texto de la información importante: inflado"]);
  });
  it.each([
    ["30% de descuento solo esta semana.", "descuento"],
    ["Niños bienvenidos. Adultos: 30% de descuento.", "descuento"],
    ["Diversión garantizada.", "inflado"],
    ["Los niños tienen un descuento.", "descuento"],
  ])("REQ-12399: en agencia «%s» sigue sin pasar", (texto, regla) => {
    expect(revisarViaje({ agencyId: "ag-exe", descriptionEs: texto })).toEqual([`texto de la descripción: ${regla}`]);
  });
});
