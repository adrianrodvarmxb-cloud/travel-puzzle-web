import { describe, expect, it } from "vitest";
import { corregirTexto, corregirViaje } from "./correccion-agencia";

describe("REQ-12401: corrección al leer de los textos de viajes de agencia", () => {
  it.each([
    ["Resto del día libre , almuerzo no incluido .", "Resto del día libre, almuerzo no incluido."],
    ["Traslado al hotel.Alojamiento.", "Traslado al hotel. Alojamiento."],
    ["La Montaña Nevada, asi como el lago.", "La Montaña Nevada, así como el lago."],
    ["A esta escena es una serie de increíbles picos menores.", "A esta escena es una serie de picos menores."],
    ["End of the tour at the Louvre Museum", "Museo del Louvre"],
  ])("REQ-12401: «%s» → «%s»", (antes, despues) => {
    expect(corregirTexto(antes, "es")).toBe(despues);
  });
  it("REQ-12401: en inglés corrige espacios y la frase fija, sin traducir el punto final", () => {
    expect(corregirTexto("This scene is a series of incredible minor peaks ,and rocks.Lunch.", "en")).toBe("This scene is a series of minor peaks ,and rocks. Lunch.");
    expect(corregirTexto("End of the tour at the Louvre Museum", "en")).toBe("End of the tour at the Louvre Museum");
  });
  it("REQ-12401: no quita adjetivos fuera de las frases fijas ni toca direcciones web, saltos ni puntos suspensivos", () => {
    const t = "Una vista increíble.\nMás en www.Ejemplo.com y Medellín.Travel ....... 10 días.";
    expect(corregirTexto(t, "es")).toBe(t);
  });
  it("REQ-12401: aplica a los campos en español y a la traducción al inglés, sin cambiar el original", () => {
    const data = {
      trip: { titleEs: "Pekín , clásico", descriptionEs: "Traslado al hotel.Alojamiento.", endPoint: "End on the spot", images: [{ key: "a.jpg", alt: "x ,y" }],
        itinerary: [{ title: "Día 1", text: "Libre , sin comida." }], createdAt: new Date(0) },
      translations: { en: { description: { text: "Hotel.Lodging.", src: "h", manual: false } }, fr: { description: { text: "Libre ; repos.", src: "h", manual: false } } },
      agencyName: "X",
    };
    const copia = structuredClone(data);
    const r = corregirViaje(data);
    expect(r.trip).toMatchObject({ titleEs: "Pekín, clásico", descriptionEs: "Traslado al hotel. Alojamiento.", endPoint: "El mismo lugar", images: data.trip.images, itinerary: [{ title: "Día 1", text: "Libre, sin comida." }] });
    expect(r.trip.createdAt).toBeInstanceOf(Date);
    expect(r.translations.en.description.text).toBe("Hotel. Lodging.");
    expect(r.translations.fr).toEqual(data.translations.fr);
    expect(data).toEqual(copia);
  });
});
