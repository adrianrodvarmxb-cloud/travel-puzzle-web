import { describe, it, expect } from "vitest";
import { leerDetalle } from "./detalle";

// Forma tomada de la documentación pública de GET /activities/:url (api.travelzee.com/docs, 30-12-2026); valores inventados.
const DETALLE = {
  status: "successful",
  data: {
    description: "<p>Nueve días &amp; ocho noches.</p>",
    cancellation_policy: "<p>25% hasta 11 días antes.</p><p>100% menos de 48 horas.</p>",
    latitude: "51.5", longitude: "-0.12", address: "Londres",
    main_image: { img_id: 1, url: "https://images.eurowelcome.co.uk/a.jpg", alt_text: "Bath" },
    images: [{ img_id: 2, url: "https://images.eurowelcome.co.uk/b.jpg", alt_text: "" }, { img_id: 3, url: "javascript:alert(1)" }],
    included: ["Hotel 4 estrellas", ""],
    excluded: ["Vuelos"],
    notes: ["Alojamiento en Londres no incluido"],
    parsed_itinerary: [{ day: 2, title: "Bath", content: ["<b>Visita</b>"] }, { day: 1, title: "Londres", content: ["Salida"] }, { title: "sin número" }],
    pickups: [{ id: 7, name: "Hotel Uno" }, { name: "sin id" }],
    hotels: [{ hotel_id: 1, name: "Grand", rating: 4, website: "https://g.example", city_name: "Bath" }],
    tour_cities: [{ city_id: 1, city_name: "Bath", country_id: 1, country_name: "Inglaterra" }],
  },
};

describe("REQ-12455: detalle de actividad de Travelzee para la ficha", () => {
  it("REQ-12455: itinerario ordenado, textos sin HTML, fotos solo https, recogidas y hoteles", () => {
    expect(leerDetalle(DETALLE)).toEqual({
      descripcion: "Nueve días & ocho noches.",
      cancelacion: ["25% hasta 11 días antes.", "100% menos de 48 horas."],
      itinerario: [{ dia: 1, titulo: "Londres", puntos: ["Salida"] }, { dia: 2, titulo: "Bath", puntos: ["Visita"] }],
      incluye: ["Hotel 4 estrellas"],
      noIncluye: ["Vuelos"],
      notas: ["Alojamiento en Londres no incluido"],
      fotos: [{ url: "https://images.eurowelcome.co.uk/a.jpg", alt: "Bath" }, { url: "https://images.eurowelcome.co.uk/b.jpg", alt: "" }],
      recogidas: [{ id: 7, nombre: "Hotel Uno" }],
      hoteles: [{ nombre: "Grand", estrellas: 4, ciudad: "Bath" }],
      ciudades: ["Bath"],
      extras: [],
    });
  });
  it("REQ-12455: lo que falta sale vacío y una respuesta que no es un detalle da null", () => {
    expect(leerDetalle({ status: "successful", data: {} })?.itinerario).toEqual([]);
    expect(leerDetalle({ status: "successful", data: {} })?.cancelacion).toEqual([]);
    expect(leerDetalle({ status: "failed" })).toBeNull();
  });
});
