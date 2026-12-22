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

describe("REQ-11704: SQL de las piezas prácticas contra SQLite", async () => {
  const { createRequire } = await import("node:module");
  const { SQL_GUARDAR_PRACTICA, SQL_LEER_PRACTICA } = await import("./practica");
  type Db = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => Record<string, unknown>[]; run: (...v: unknown[]) => unknown; get: (...v: unknown[]) => Record<string, unknown> | undefined } };
  const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };
  function db() {
    const d = new DatabaseSync(":memory:");
    d.exec(`CREATE TABLE "Tour"("id" TEXT PRIMARY KEY, "providerId" TEXT, "isActive" INTEGER, "slug" TEXT, "includes" TEXT, "excludes" TEXT, "meetingPoint" TEXT, "providerNotes" TEXT);
      CREATE TABLE "TourTranslation"("tourId" TEXT, "language" TEXT, "srcHash" TEXT);
      CREATE TABLE "TourPracticaTraduccion"("tourId" TEXT NOT NULL, "language" TEXT NOT NULL, "includes" TEXT NOT NULL, "excludes" TEXT NOT NULL, "meetingPoint" TEXT, "providerNotes" TEXT, "srcHash" TEXT NOT NULL, "updatedAt" TEXT NOT NULL, PRIMARY KEY ("tourId", "language"));
      INSERT INTO "Tour" VALUES ('a', 'tangol', 1, 'a', '["Traslado"]', '[]', '{"title":"<p>Hotel</p>"}', '<p>Nota</p>'),
        ('b', 'tangol', 1, 'b', '[]', '[]', NULL, NULL), ('c', 'freetour', 1, 'c', '[]', '[]', NULL, NULL), ('d', 'tangol', 0, 'd', '[]', '[]', NULL, NULL);
      INSERT INTO "TourTranslation" VALUES ('a', 'pt', 'h'), ('a', 'en', 'h'), ('b', 'en', NULL), ('c', 'en', 'h'), ('d', 'en', 'h');`);
    return d;
  }

  it("REQ-11704: pide solo Tangol visible con el idioma traducido por el cron, el inglés primero, y salta lo ya guardado", () => {
    const d = db();
    const filas = d.prepare(SQL_PRACTICA_PENDIENTES).all(10);
    expect(filas.map((r) => `${r.tourId}:${r.language}`)).toEqual(["a:en", "a:pt"]);
    expect(practicaDeFila(filas[0])).toEqual({ includes: ["Traslado"], excludes: [], meetingPoint: "<p>Hotel</p>", providerNotes: "<p>Nota</p>" });
    d.prepare(SQL_GUARDAR_PRACTICA).run("a", "en", '["Transfer"]', "[]", "<p>Hotel</p>", null, "h1", "2026-12-20");
    expect(d.prepare(SQL_PRACTICA_PENDIENTES).all(10).map((r) => `${r.tourId}:${r.language}`)).toEqual(["a:pt"]);
    expect(practicaDeFila(d.prepare(SQL_LEER_PRACTICA).get("a", "en"))?.includes).toEqual(["Transfer"]);
  });
});
