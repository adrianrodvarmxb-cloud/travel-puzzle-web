// REQ-11704: «Incluye», «No incluye», punto de encuentro e información importante de Tangol traducidos.
// npx vitest run src/traducciones/lib/practica.test.ts
import { describe, expect, it } from "vitest";
import { aplicarPractica, armarPractica, fuentePractica, huellaPractica, practicaDeFila, SQL_PRACTICA_PENDIENTES, type PracticaEs } from "./practica";

const ES: PracticaEs = {
  includes: ["Pick up y drop off desde hoteles céntricos. - Show de tango y folklore"],
  excludes: ["Propina (opcional)"],
  meetingPoint: "<p>Cena Show&nbsp;</p><ul><li>Sin Traslado: 20:00hs&nbsp;</li></ul>",
  providerNotes: "<p>- Vestimenta elegante sport. - Consultar por traslados con Tangol en Palermo</p>",
};

describe("REQ-11704: textos prácticos de Tangol en otros idiomas", () => {
  it("REQ-11704: arma las piezas con llave estable y salta lo vacío", () => {
    expect(fuentePractica(ES)).toEqual({
      "includes.0": "Pick up y drop off desde hoteles céntricos. - Show de tango y folklore",
      "excludes.0": "Propina (opcional)",
      meetingPoint: "<p>Cena Show&nbsp;</p><ul><li>Sin Traslado: 20:00hs&nbsp;</li></ul>",
      providerNotes: "<p>- Vestimenta elegante sport. - Consultar por traslados con Tangol en Palermo</p>",
    });
    expect(fuentePractica({ includes: [" ", ""], excludes: [], meetingPoint: null, providerNotes: "  " })).toEqual({});
  });

  it("REQ-11704: la huella cambia si cambia cualquiera de los cuatro textos del español", () => {
    const h = huellaPractica(ES);
    expect(huellaPractica({ ...ES })).toBe(h);
    expect(huellaPractica({ ...ES, excludes: ["Propinas"] })).not.toBe(h);
    expect(huellaPractica({ ...ES, providerNotes: null })).not.toBe(h);
  });

  it("REQ-11704: arma la traducción solo si llegaron todas las piezas, y quita el nombre del proveedor", () => {
    const f = fuentePractica(ES);
    const r = {
      "includes.0": "Pick-up and drop-off from central hotels. - Tango and folklore show",
      "excludes.0": "Tip (optional)",
      meetingPoint: "<p>Dinner show</p><ul><li>Without transfer: 8:00 pm</li></ul>",
      providerNotes: "<p>- Smart casual dress. - Ask about transfers with Tangol in Palermo</p>",
    };
    const p = armarPractica(f, r);
    expect(p?.includes).toEqual(["Pick-up and drop-off from central hotels. - Tango and folklore show"]);
    expect(p?.excludes).toEqual(["Tip (optional)"]);
    expect(p?.meetingPoint).toContain("Without transfer");
    expect(p?.providerNotes).not.toMatch(/tangol/i);
    expect(armarPractica(f, { ...r, "excludes.0": " " })).toBeNull();
  });

  it("REQ-11704: la ficha en inglés usa la traducción; sin ella, el español de siempre", () => {
    const row = { includes: ES.includes, excludes: ES.excludes, meetingPoint: { title: ES.meetingPoint, coordinates: "1,2" }, providerNotes: ES.providerNotes };
    const en = { includes: ["Hotel pick-up"], excludes: ["Tip"], meetingPoint: "<p>Dinner show</p>", providerNotes: "<p>Smart casual dress.</p>" };
    expect(aplicarPractica(row, en)).toEqual({ includes: ["Hotel pick-up"], excludes: ["Tip"], meetingPoint: { title: "<p>Dinner show</p>", coordinates: "1,2" }, providerNotes: "<p>Smart casual dress.</p>" });
    expect(aplicarPractica(row, null)).toBe(row);
    // Una pieza que el español no tenía queda como estaba.
    expect(aplicarPractica({ ...row, meetingPoint: null }, { ...en, meetingPoint: null }).meetingPoint).toBeNull();
  });

  it("REQ-11704: lee la fila guardada (JSON en texto) y descarta la que no sirve", () => {
    expect(practicaDeFila({ includes: '["A"]', excludes: "[]", meetingPoint: "<p>M</p>", providerNotes: null })).toEqual({ includes: ["A"], excludes: [], meetingPoint: "<p>M</p>", providerNotes: null });
    expect(practicaDeFila(null)).toBeNull();
    expect(practicaDeFila({ includes: "no json", excludes: null, meetingPoint: null, providerNotes: null })).toEqual({ includes: [], excludes: [], meetingPoint: null, providerNotes: null });
  });

  it("REQ-11704: pendientes solo de Tangol visibles, con el título ya traducido, primero el inglés", () => {
    expect(SQL_PRACTICA_PENDIENTES).toMatch(/'tangol'/);
    expect(SQL_PRACTICA_PENDIENTES).toMatch(/TourPracticaTraduccion/);
    expect(SQL_PRACTICA_PENDIENTES).toMatch(/CASE y\."language" WHEN 'en' THEN 0/);
  });
});
