/**
 * REQ-11032 (folio abierto; hallazgo de la revisión SEO del 17-12-2026, frente #1122): la description de la ficha suma
 * «un punto destacado» propio del producto, además de duración y precio, para que miles de fichas no compartan la misma
 * frase. El precio sale con el mismo formato que se ve en la ficha («MXN $1,810»).
 */
import { describe, expect, it } from "vitest";
import { destinationTree, findCity } from "@/destinations/lib/catalog";
import { fx, tour } from "@/destinations/fixtures/destinos";
import { tourPage } from "@/destinations/lib/page-model";
import { fichaDescription, fichaHighlight } from "./titles";

const site = "https://travelpuzzle.com.mx";
const now = new Date("2026-11-05T12:00:00Z");

function meta(providerId: string, over: Record<string, unknown>, detail: Record<string, unknown>) {
  const row = tour(10, 1, { title: "Centro Histórico a pie", provider: "Guía Ana", duration: "2:30", ...over });
  const { country, city } = findCity(destinationTree({ ...fx, tours: [row], trips: [], now }), "mx", "ciudad-de-mexico")!;
  const card = [...city.freeTours, ...city.paidTours][0];
  return tourPage({ country, city, tour: { ...card, providerId }, siteUrl: site, lang: "es", detail: { providerId, ...detail } }).meta;
}

describe("REQ-11032: punto destacado en la description de la ficha", () => {
  it("REQ-11032: fichaHighlight toma la primera oración del resumen, sin cortar palabras", () => {
    expect(fichaHighlight("Recorre los murales de Diego Rivera en el Palacio Nacional. Después, comida típica.")).toBe("Recorre los murales de Diego Rivera en el Palacio Nacional.");
    expect(fichaHighlight("   ")).toBeNull();
    expect(fichaHighlight(null)).toBeNull();
    expect(fichaHighlight("a".repeat(200))!.length).toBeLessThanOrEqual(100);
  });

  it("REQ-11032: el destacado va primero y se conservan duración y precio", () => {
    expect(fichaDescription("Tour en Cusco con un guía local.", { duration: "3 h", price: "Desde MXN $1,810", highlight: "Camina por el Valle Sagrado." }, "es"))
      .toBe("Camina por el Valle Sagrado. Tour en Cusco con un guía local. Duración: 3 h. Desde MXN $1,810.");
  });

  // Decisión de Adri (18-12-2026 04:43 UTC, tarjeta del PR 1372): «opción B», solo arreglar el precio. El resumen del
  // proveedor no entra (llega en español argentino); la descripción propia por ficha y en 6 idiomas va en REQ-11519.
  it("REQ-11032: la description no usa el resumen del proveedor (decisión del PO, opción B)", () => {
    const m = meta("tangol", { price: 1810, currency: "MXN" }, { brief: "Descubrí las pirámides del Sol y la Luna con entrada incluida. Regreso al hotel." });
    expect(m.description).not.toContain("Descubrí");
    expect(m.description).toContain("Desde MXN $1,810.");
  });

  it("REQ-11032: el precio sale con el formato que se ve en la ficha (miles con coma y símbolo)", () => {
    const m = meta("tangol", { price: 1810, currency: "MXN" }, { brief: null });
    expect(m.description).toContain("Desde MXN $1,810.");
    expect(m.description).not.toContain("MXN 1810");
  });

  // Preview 18-12: el punto de encuentro de FREETOUR también llega en inglés («Pick up from your hotel…»); ya no se usa.
  it("REQ-11032: FREETOUR no copia su resumen (REQ-10816) ni su punto de encuentro (llega en otro idioma)", () => {
    const m = meta("freetour", { price: 0, currency: "EUR" }, { brief: "Texto del proveedor que no se copia.", meetingPoint: { title: "Pick up from your hotel in Arequipa" } });
    expect(m.description).not.toContain("Texto del proveedor");
    expect(m.description).not.toContain("Pick up");
    expect(m.description).not.toContain("Punto de encuentro");
  });

  it("REQ-11032: sin tipo de cambio, el precio en divisa sale sin símbolo repetido («EUR 112», no «EUR €112»)", () => {
    const m = meta("tangol", { price: 112, currency: "EUR" }, { brief: null });
    expect(m.description).toContain("Desde EUR 112.");
    expect(m.description).not.toContain("€");
  });

  it("REQ-11032: la description no pasa de 155 caracteres", () => {
    const m = meta("tangol", { price: 1810, currency: "MXN" }, { brief: `${"Recorrido largo por barrios y mercados ".repeat(2)}.` });
    expect(m.description.length).toBeLessThanOrEqual(155);
  });

  it("REQ-11032: sin resumen ni punto de encuentro, la description es la de antes", () => {
    const m = meta("tangol", { price: 0, currency: "MXN" }, {});
    expect(m.description.startsWith("Tour en Ciudad de México") || m.description.startsWith("Free tour en Ciudad de México")).toBe(true);
  });

  // Hallazgo del preview (17-12): el recorte se comía el precio y salía el punto de encuentro del proveedor en inglés.
  it("REQ-11032: con texto largo se recorta el destacado, nunca la duración ni el precio", () => {
    const d = fichaDescription("Circuito (varios días) en Cusco con un guía local. Cancelación con reembolso hasta 24 h antes.", { duration: "10 h", price: "Desde MXN $16,980", highlight: "Camina por el Camino Inca clásico hasta la Puerta del Sol con vistas a la ciudadela." }, "es");
    expect(d.length).toBeLessThanOrEqual(155);
    expect(d.endsWith("Duración: 10 h. Desde MXN $16,980.")).toBe(true);
  });

  it("REQ-11032: un proveedor con costo sin resumen no usa su punto de encuentro (texto del proveedor, otro idioma)", () => {
    const m = meta("tangol", { price: 1810, currency: "MXN" }, { brief: null, meetingPoint: { title: "Pick up from your hotel in Arequipa" } });
    expect(m.description).not.toContain("Pick up");
    expect(m.description).toContain("Desde MXN $1,810.");
  });

  // Preview 18-12: el resumen de Tangol llega con HTML («<p>Viví… <strong>JOYÀ</strong>…»).
  it("REQ-11032: el destacado no lleva etiquetas HTML ni entidades", () => {
    expect(fichaHighlight("<p>Disfruta una noche con <strong>JOYÀ</strong>, el espectáculo.</p><p>Otra cosa.</p>")).toBe("Disfruta una noche con JOYÀ, el espectáculo.");
    expect(fichaHighlight("&lt;p&gt;Cena &amp; show en Cancún.&lt;/p&gt;")).toBe("Cena & show en Cancún.");
  });

  // Preview 18-12: «🏔️ Descubrí…» y la frase base cortada a media palabra («con un…»).
  it("REQ-11032: sin emojis y, si no cabe completa, la frase base se omite en vez de cortarse", () => {
    expect(fichaHighlight("🏔️ Descubre el Cerro Tronador.")).toBe("Descubre el Cerro Tronador.");
    const d = fichaDescription("Excursión de un día en Antofagasta De La Sierra con un guía local.", { duration: null, price: "Desde MXN $13,080", highlight: "Conoce un salar no solo panorámico sino lleno de historia en la provincia de Catamarca." }, "es");
    expect(d).toBe("Conoce un salar no solo panorámico sino lleno de historia en la provincia de Catamarca. Desde MXN $13,080.");
  });
});
