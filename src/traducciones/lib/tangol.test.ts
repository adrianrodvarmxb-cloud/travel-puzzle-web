// REQ-11427 REQ-11529 y REQ-11033 REQ-11529 (traducción de los tours de Tangol con IA, gate #4 del 6-12-2026). Folio propio el 21-12-2026.
// npx vitest run src/traducciones/lib/tangol.test.ts
import { describe, expect, it } from "vitest";
import { armarTraduccion, fuenteTour, huellaTour, idiomasPendientes, MAX_CARACTERES_PIEZA, MAX_CARACTERES_TOUR, promptTour, SQL_GUARDAR } from "./tangol";

const es = {
  title: "Visita y cata de vinos",
  brief: '<div style="text-align: justify;"><b>Descubrí</b> la bodega&nbsp;más alta</div>',
  description: '<p style="color:red"><span style="font-size:11pt">Recorrido por la bodega.</span></p><p>Incluye <strong>cata</strong>.</p>',
  url: "/destinos/ar/cafayate",
};

describe("REQ-11033: texto de origen del tour de Tangol (lo mismo que pinta la ficha)", () => {
  it("REQ-11529 REQ-11033: título y resumen en texto plano; descripción con HTML ligero sin estilos", () => {
    expect(fuenteTour(es)).toEqual({
      title: "Visita y cata de vinos",
      brief: "Descubrí la bodega más alta",
      "description.0": "<p>Recorrido por la bodega.</p><p>Incluye <strong>cata</strong>.</p>",
    });
  });
  it("REQ-11529 REQ-11033: una descripción larga se parte por párrafos en piezas acotadas", () => {
    const p = `<p>${"Frase larga del recorrido. ".repeat(40)}</p>`; // ~1,080 caracteres
    const f = fuenteTour({ ...es, description: p.repeat(8) });
    const piezas = Object.keys(f).filter((k) => k.startsWith("description."));
    expect(piezas.length).toBeGreaterThan(1);
    for (const k of piezas) expect(f[k].length).toBeLessThanOrEqual(MAX_CARACTERES_PIEZA);
    expect(piezas.map((k) => f[k]).join("")).toBe(p.repeat(8));
  });
  it("REQ-11529 REQ-11033: sin descripción ni resumen, solo el título", () => {
    expect(fuenteTour({ title: "Tour", brief: null, description: "<p> </p>", url: "/x" })).toEqual({ title: "Tour" });
    expect(MAX_CARACTERES_TOUR).toBeGreaterThan(MAX_CARACTERES_PIEZA);
  });
});

describe("REQ-11033: huella del español y qué idiomas faltan (no se pisa una fila ajena)", () => {
  const h = huellaTour(es);
  it("REQ-11529 REQ-11033: la huella cambia si cambia el español", () => {
    expect(huellaTour({ ...es })).toBe(h);
    expect(huellaTour({ ...es, brief: "otro" })).not.toBe(h);
  });
  it("REQ-11529 REQ-11033: falta o vieja → pendiente; al día o sin huella (fila ajena o a mano) → no", () => {
    const otras = [
      { language: "en", srcHash: h },
      { language: "pt", srcHash: "vieja" },
      { language: "de", srcHash: null },
    ];
    expect(idiomasPendientes(h, otras)).toEqual(["pt", "fr", "it"]);
    expect(idiomasPendientes(h, [])).toEqual(["en", "pt", "de", "fr", "it"]);
  });
});

describe("REQ-11033: fila traducida", () => {
  const fuente = { title: "Cata", brief: "Bodega", "description.0": "<p>Uno.</p>", "description.1": "<p>Dos.</p>" };
  it("REQ-11529 REQ-11033: une las piezas de la descripción y quita el nombre del proveedor", () => {
    const r = armarTraduccion(fuente, { title: "Wine tasting with Tangol", brief: "Winery (tangol.com)", "description.0": "<p>One.</p>", "description.1": "<p>Two. Book at tangol.com.</p>" });
    expect(r).toEqual({ title: "Wine tasting with", brief: "Winery", description: "<p>One.</p><p>Two.</p>" });
  });
  it("REQ-11529 REQ-11033: si falta una pieza o el título queda vacío, no se guarda nada", () => {
    expect(armarTraduccion(fuente, { title: "Tasting", brief: "Winery", "description.0": "<p>One.</p>" })).toBeNull();
    expect(armarTraduccion({ title: "Tangol" }, { title: "Tangol" })).toBeNull();
  });
  it("REQ-11529 REQ-11033: sin resumen ni descripción en español, quedan en null", () => {
    expect(armarTraduccion({ title: "Cata" }, { title: "Tasting" })).toEqual({ title: "Tasting", brief: null, description: null });
  });
});

describe("REQ-11427: prompt y escritura", () => {
  it("REQ-11529 REQ-11427: el prompt pide conservar las etiquetas HTML y el glosario (Travel Puzzle, Free tour, marcas y lugares)", () => {
    const m = promptTour("pt", { title: "Cata" });
    expect(m[0].content).toMatch(/HTML/);
    expect(m[0].content).toMatch(/Travel Puzzle/);
    expect(m[0].content).toMatch(/Brazilian Portuguese/);
    expect(m[1].content).toBe(JSON.stringify({ title: "Cata" }));
  });
  it("REQ-11529 REQ-11033: el UPSERT nunca pisa una fila sin huella (ajena o a mano) y nunca toca el español", () => {
    expect(SQL_GUARDAR).toMatch(/ON CONFLICT \("tourId", "language"\) DO UPDATE/);
    expect(SQL_GUARDAR).toMatch(/WHERE "TourTranslation"\."srcHash" IS NOT NULL/);
    expect(SQL_GUARDAR).toMatch(/"language" <> 'es'|excluded\."language" <> 'es'/);
  });
});
