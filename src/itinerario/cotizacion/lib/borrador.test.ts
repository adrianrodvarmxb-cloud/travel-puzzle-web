import { describe, expect, it } from "vitest";
import { borradorDeTexto, diasATexto, parseDias } from "./borrador";

const PDF = `# cotizacion.pdf
## Contents
### Page 1
Japón clásico
Día 1: Llegada a Tokio
Traslado al hotel.
Día libre para descansar.
**DÍA 2 – Asakusa y Ueno**
Templo Senso-ji.
### Page 2
Día 3
Monte Fuji de día completo.
Incluye
• 7 noches de hotel
- Pase de tren
El precio no incluye:
* Vuelos internacionales
`;

describe("REQ-12509: borrador de itinerario desde una cotización", () => {
  it("REQ-12509: separa días, incluye y no incluye, sin las marcas del PDF", () => {
    const b = borradorDeTexto(PDF);
    expect(b.itinerary).toEqual([
      { title: "Llegada a Tokio", text: "Traslado al hotel.\nDía libre para descansar." },
      { title: "Asakusa y Ueno", text: "Templo Senso-ji." },
      { title: "Día 3", text: "Monte Fuji de día completo." },
    ]);
    expect(b.includes).toEqual(["7 noches de hotel", "Pase de tren"]);
    expect(b.excludes).toEqual(["Vuelos internacionales"]);
  });
  it("REQ-12509: sin «Día N» no inventa nada", () => {
    expect(borradorDeTexto("Precio por persona\n12 días en Japón")).toEqual({ itinerary: [], includes: [], excludes: [] });
  });
  it("REQ-12509: lo que el equipo edita vuelve a leerse igual", () => {
    const d = borradorDeTexto(PDF).itinerary;
    expect(parseDias(diasATexto(d))).toEqual(d);
  });
  it("REQ-12509: respeta los topes del viaje", () => {
    const [d] = parseDias(`Día 1: ${"a".repeat(200)}\n${"b".repeat(4000)}`);
    expect([d.title.length, d.text.length]).toEqual([140, 3000]);
  });
});
