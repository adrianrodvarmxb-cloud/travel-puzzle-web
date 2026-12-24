import { describe, it, expect } from "vitest";
import { HOME_TITLE, homeDescription, hubTitle, freeToursCityTitle, tourTitle, findDuplicateTitles, capFichaTitle } from "./titles";

describe("REQ-099: titles únicos por tipo de página", () => {
  it("REQ-099: home con marca, qué ofrece y alcance", () => {
    expect(HOME_TITLE).toBe("Travel Puzzle – Experiencias, traslados y free tours en todo el mundo");
  });
  it("REQ-099: la description de la home menciona los destinos principales (máx. 160)", () => {
    const d = homeDescription(["Perú", "China", "México"]);
    expect(d).toContain("Perú, China y México");
    expect(d.length).toBeLessThanOrEqual(161);
    expect(homeDescription([])).not.toContain(" y .");
    // REQ-12200 (PO, 23-12-2026): con costo primero; reemplaza el orden de REQ-173.
    expect(d.startsWith("Experiencias, traslados y free tours en Perú")).toBe(true);
  });
  it("REQ-099: hubs empiezan por la sección y la marca va al final", () => {
    expect(hubTitle("Ciudad de México")).toBe("Ciudad de México | Travel Puzzle");
    expect(hubTitle("La Primera Pieza")).toBe("La Primera Pieza | Travel Puzzle");
  });
  it("REQ-099: ciudades de free tours", () => {
    expect(freeToursCityTitle("Lima")).toBe("Free tours en Lima: tú decides cuánto vale | Travel Puzzle");
  });
  it("REQ-099: fichas: free tour o tour de pago", () => {
    expect(tourTitle({ title: "Free Tour del Centro", city: "Lima", isFreeTour: true })).toBe("Free Tour del Centro – Free tour en Lima | Travel Puzzle");
    expect(tourTitle({ title: "Machu Picchu", city: "Cusco", isFreeTour: false })).toBe("Machu Picchu – Tour en Cusco | Travel Puzzle");
  });
  it("REQ-099: detecta titles repetidos entre páginas distintas", () => {
    const dups = findDuplicateTitles([
      { url: "/a", title: "X | Travel Puzzle" },
      { url: "/b", title: "x | travel puzzle " },
      { url: "/c", title: "Y | Travel Puzzle" },
    ]);
    expect(dups).toEqual([{ title: "x | travel puzzle", urls: ["/a", "/b"] }]);
  });
});

describe("REQ-11141: title de ficha con tope de 60 (PO 6-12-2026)", () => {
  it("REQ-11141: si cabe, no cambia (marca incluida)", () => {
    expect(capFichaTitle("Free tour por Cusco – Free tour en Cusco | Travel Puzzle")).toBe("Free tour por Cusco – Free tour en Cusco | Travel Puzzle");
  });
  it("REQ-11141: si se pasa, primero quita la marca", () => {
    const t = capFichaTitle("Valle Sagrado de los Incas completo – Tour en Cusco | Travel Puzzle");
    expect(t).toBe("Valle Sagrado de los Incas completo – Tour en Cusco");
  });
  it("REQ-11141: si aún se pasa, recorta en palabra completa y nunca supera 60", () => {
    const t = capFichaTitle("Machu Picchu Full Day desde Cusco con almuerzo buffet y guía – Excursión desde Cusco | Travel Puzzle");
    expect(t.length).toBeLessThanOrEqual(60);
    expect(t.endsWith("…")).toBe(true);
    expect(t).not.toContain("Travel Puzzle");
  });
});
