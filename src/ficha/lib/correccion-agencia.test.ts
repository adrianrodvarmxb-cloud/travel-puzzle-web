import { describe, expect, it } from "vitest";
import { toCard } from "@/trips/public-load";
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
  it("REQ-12401: aplica a los campos en español y a las traducciones, sin cambiar el original", () => {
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
    expect(r.translations.fr.description.text).toBe("Libre ; repos.");
    expect(data).toEqual(copia);
  });
});

describe("REQ-12401: en, pt, fr, de, it y tarjetas", () => {
  it.each([
    ["pt", "Manhã livre , sem almoço.Hospedagem.", "Manhã livre, sem almoço. Hospedagem."],
    ["de", "Freizeit ; ohne Mittagessen . Übernachtung.Ende.", "Freizeit; ohne Mittagessen. Übernachtung. Ende."],
    ["it", "Tempo libero , senza pranzo.Alloggio.", "Tempo libero, senza pranzo. Alloggio."],
    ["fr", "Palais , jardins ; sans transport . Hébergement.", "Palais, jardins ; sans transport. Hébergement."],
  ] as const)("REQ-12401: %s", (lang, antes, despues) => {
    expect(corregirTexto(antes, lang)).toBe(despues);
  });
  it("REQ-12401: la tarjeta de un viaje de agencia sale corregida; la de un viaje propio no cambia", () => {
    const t = { id: "1", slug: "a", code: "X", kind: "multi_day", titleEs: "Pekín , clásico", summaryEs: "Hotel.Alojamiento.", images: [], countries: [], cities: [], durationDays: 4,
      priceFrom: null, currency: "MXN", options: [], cancellation: { type: "standard", tiers: [] }, meetingPoints: [], translations: { fr: { summary: { text: "Palais , jardins ; visite.", src: "h", manual: false } } } };
    const card = (agencyId: string | null, lang: string) => toCard({ ...t, agencyId } as unknown as Parameters<typeof toCard>[0], lang, null, new Date("2026-12-25"));
    expect(card("ag-fch", "es")).toMatchObject({ title: "Pekín, clásico", summary: "Hotel. Alojamiento." });
    expect(card("ag-fch", "fr").summary).toBe("Palais, jardins ; visite.");
    expect(card(null, "es").summary).toBe("Hotel.Alojamiento.");
  });
});

// REQ-12402: tarifario Tour Regular 2027-2028 de Fantástica China: en algunos días y fechas la salida se garantiza desde 4.
describe("REQ-12402: mínimo de salida garantizada de Fantástica China", () => {
  const viaje = (code: string) => corregirViaje({
    trip: { code, descriptionEs: "Recorrido en tour regular con salidas garantizadas desde 2 personas operado por Fantástica China." },
    translations: {
      en: { description: { text: "Regular tour with guaranteed departures from 2 people operated by Fantástica China" } },
      pt: { description: { text: "Tour regular com saidas garantidas desde 2 pessoas operado por Fantastica China" } },
      fr: { description: { text: "Tour régulier avec départs garantis à partir de 2 personnes opéré par Fantástica China" } },
      de: { description: { text: "Reguläre Tour mit garantierten Abfahrten ab 2 Personen, durchgeführt von Fantástica China" } },
      it: { description: { text: "Tour regolare con partenze garantite già da 2 persone operato da Fantástica China" } },
    },
  });
  it("REQ-12402: agrega «desde 4» en los 6 idiomas y no se repite al pasar dos veces", () => {
    const r = viaje("FCH-CN-C10-001");
    expect(r.trip.descriptionEs).toBe("Recorrido en tour regular con salidas garantizadas desde 2 personas (desde 4 en algunos días y fechas de salida) operado por Fantástica China.");
    const tx = (l: "en" | "pt" | "fr" | "de" | "it") => r.translations[l].description.text;
    expect(tx("en")).toContain("from 2 people (from 4 on some departure days and dates) operated");
    expect(tx("pt")).toContain("desde 2 pessoas (a partir de 4 em alguns dias e datas de saída) operado");
    expect(tx("fr")).toContain("de 2 personnes (à partir de 4 certains jours et à certaines dates de départ) opéré");
    expect(tx("de")).toContain("ab 2 Personen (an manchen Abfahrtstagen und -terminen ab 4), durchgeführt");
    expect(tx("it")).toContain("da 2 persone (da 4 in alcuni giorni e date di partenza) operato");
    expect(corregirViaje(r)).toEqual(r);
  });
  it("REQ-12402: el programa que el tarifario garantiza siempre desde 2 no cambia (Ruta de la Seda)", () => {
    expect(viaje("FCH-CN-C13-013").trip.descriptionEs).toContain("desde 2 personas operado");
  });
});
