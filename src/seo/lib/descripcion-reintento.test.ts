// REQ-11590: el 38 % de las descriptions no pasaba las reglas; se corrige sin bajar las reglas. npx vitest run src/seo/lib/descripcion-reintento.test.ts
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { MARCA_RECHAZO, problemasDescripcion, promptCorreccion, promptDescripcion, SQL_GUARDAR, SQL_HECHAS, SQL_PENDIENTES, type FuenteDescripcion } from "./descripcion-propia";
import { correrDescripciones, type CronDescripcionesDeps } from "../descripciones-cron";

const f = (o: Partial<FuenteDescripcion> = {}): FuenteDescripcion => ({
  tourId: "t1", proveedor: "freetour", operador: "Guías del Sur", titulo: "Free tour por el centro histórico de Lima",
  resumen: "Un paseo por la Plaza de Armas.", descripcion: "<p>Recorremos la Plaza de Armas y la Catedral.</p>",
  ciudad: "Lima", pais: "Perú", duracion: "2:30", calificacion: 4.83, numResenas: 1250, resenas: [], ...o,
});
const BUENO = "Recorre la Plaza de Armas y la Catedral de Lima con un guía local en un paseo de 2 h 30 min por el centro histórico.";
const LARGO = `${BUENO} ${BUENO}`;

describe("REQ-11590: menos rechazos sin bajar las reglas", () => {
  it("REQ-11590: el número de reseñas escrito con separador de miles es un dato, no una cifra inventada", () => {
    const t = "Más de 1,250 viajeros califican con 4.8 este paseo por la Plaza de Armas y la Catedral de Lima con guía local.";
    expect(problemasDescripcion(t, "es", f())).toEqual([]);
    expect(problemasDescripcion(t.replace("1,250", "1.250"), "es", f())).toEqual([]);
    expect(problemasDescripcion(t.replace("1,250", "1,300"), "es", f()).join()).toMatch(/cifras/);
  });

  it("REQ-11590: el prompt pide cifras exactas y no repetir el nombre de la experiencia; la corrección lleva los motivos", () => {
    const sistema = promptDescripcion(f())[0].content;
    expect(sistema).toContain("No repitas el nombre de la experiencia palabra por palabra");
    expect(sistema).toContain("cópiala exacta de los datos");
    const m = promptCorreccion(f(), `{"es":"${LARGO}"}`, ["es: largo 231 (de 70 a 155)"]);
    expect(m.map((x) => x.role)).toEqual(["system", "user", "assistant", "user"]);
    expect(m[3].content).toContain("es: largo 231 (de 70 a 155)");
    expect(m[3].content).toContain("JSON completo");
  });

  it("REQ-11590: si el español no pasa, el cron pide una corrección con los motivos y guarda la que pasa", async () => {
    const llamadas: number[] = [];
    const guardados: unknown[][] = [];
    const d: CronDescripcionesDeps = {
      encendido: true, reloj: () => 0, ahora: () => "2026-12-18T17:00:00.000Z", tablaExiste: async () => true,
      pendientes: async () => ["t1"],
      fuente: async (id) => ({ id, proveedor: "tangol", operador: "Guías del Sur", titulo: f().titulo, resumen: f().resumen, descripcion: f().descripcion, ciudad: "Lima", pais: "Perú", duracion: "2:30", calificacion: 4.83, numResenas: 1250 }),
      resenas: async () => [],
      ai: async (m) => { llamadas.push(m.length); return JSON.stringify({ es: m.length > 2 ? BUENO : LARGO }); },
      guardar: async (...a) => { guardados.push(a); },
    };
    const r = await correrDescripciones(d);
    expect(llamadas).toEqual([2, 4]);
    expect(r.guardados).toEqual([{ tourId: "t1", idiomas: ["es"] }]);
    expect(guardados[0][2]).toBe(BUENO);
  });

  it("REQ-11590: si tampoco pasa la corrección, la marca guarda el motivo (para medirlo) y no se vuelve a intentar", async () => {
    const guardados: unknown[][] = [];
    const d: CronDescripcionesDeps = {
      encendido: true, reloj: () => 0, ahora: () => "2026-12-18T17:00:00.000Z", tablaExiste: async () => true,
      pendientes: async () => ["t1"],
      fuente: async (id) => ({ id, proveedor: "tangol", titulo: f().titulo, ciudad: "Lima", pais: "Perú", numResenas: 0 }),
      resenas: async () => [], ai: async () => JSON.stringify({ es: LARGO }),
      guardar: async (...a) => { guardados.push(a); },
    };
    const r = await correrDescripciones(d);
    expect(r.sinPropia[0].motivo).toMatch(/largo/);
    expect(guardados).toHaveLength(1);
    expect(guardados[0][2]).toBe("");
    expect(String(guardados[0][3])).toMatch(new RegExp(`^${MARCA_RECHAZO}.*largo`));
    expect(String(guardados[0][3]).length).toBeLessThanOrEqual(500);
  });

  it("REQ-11590: las marcas vacías de antes (sin motivo) vuelven a la cola; las nuevas y las «sin-datos», no", () => {
    type Db = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => Record<string, unknown>[]; run: (...v: unknown[]) => unknown } };
    const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };
    const d = new DatabaseSync(":memory:");
    d.exec(`CREATE TABLE "Tour"("id" TEXT PRIMARY KEY, "reviewsNumber" INTEGER, "isActive" INTEGER);
      INSERT INTO "Tour" VALUES ('ok', 9, 1), ('viejo', 8, 1), ('nuevo', 7, 1), ('escala', 6, 1), ('sd', 6, 1), ('nada', 5, 1);`);
    d.exec(readFileSync("migrations/0050_tour_descripcion_propia.sql", "utf8"));
    d.prepare(SQL_GUARDAR).run("ok", "es", "Texto", "h", "x");
    d.prepare(SQL_GUARDAR).run("viejo", "es", "", "abc123", "x");
    d.prepare(SQL_GUARDAR).run("nuevo", "es", "", `${MARCA_RECHAZO}es: largo 200`, "x");
    d.prepare(SQL_GUARDAR).run("escala", "es", "", "rechazo:es: cifras que no están en los datos: 5", "x");
    d.prepare(SQL_GUARDAR).run("sd", "es", "", "sin-datos", "x");
    expect(d.prepare(SQL_PENDIENTES).all(10).map((r) => r.id)).toEqual(["viejo", "escala", "nada"]);
    // La lista guardada (REQ-11454) usa la misma regla: si «viejo» contara como hecho, nunca se reintentaría.
    expect(d.prepare(SQL_HECHAS).all('["ok","viejo","nuevo","escala","sd","nada"]').map((r) => r.id).sort()).toEqual(["nuevo", "ok", "sd"]);
  });

  it("REQ-11590: «4.8 de 5» no cuenta como cifra inventada (es la escala del dato); un 5 suelto o sin calificación, sí", () => {
    const con = { ...f(), calificacion: 4.81 };
    const cifras = (t: string, l: "es" | "en" | "de", x: FuenteDescripcion) => problemasDescripcion(t, l, x).filter((p) => p.startsWith("cifras"));
    expect(cifras("Con una calificación de 4.8 de 5 de los viajeros.", "es", con)).toEqual([]);
    expect(cifras("Rated 4.8 out of 5 by travellers.", "en", con)).toEqual([]);
    expect(cifras("Bewertet mit 4,8 von 5 Punkten.", "de", con)).toEqual([]);
    expect(cifras("Recorre 5 barrios con calificación 4.8.", "es", con)).toEqual(["cifras que no están en los datos: 5"]);
    expect(cifras("Calificación de 4.8 de 5.", "es", { ...f(), calificacion: null })).not.toEqual([]);
  });
});
