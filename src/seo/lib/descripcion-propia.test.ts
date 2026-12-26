// REQ-11519: description propia de cada ficha en 6 idiomas. npx vitest run src/seo/lib/descripcion-propia.test.ts
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import {
  descripcionesValidas, descripcionGuardada, duracionLegible, fuenteDeFila, huellaDescripcion, problemasDescripcion, promptDescripcion,
  resenasUtiles, tocaCorrerDescripciones, descripcionesEncendidas, SQL_FUENTE, SQL_GUARDAR, SQL_LEER, SQL_PENDIENTES, SQL_RESENAS, SQL_TABLA_EXISTE, type FuenteDescripcion,
} from "./descripcion-propia";
import { correrDescripciones, type CronDescripcionesDeps } from "../descripciones-cron";
import { descripcionPropia } from "../descripcion-ficha";

import { expandirWrangler } from "@/site/lib/banderas";
const f = (o: Partial<FuenteDescripcion> = {}): FuenteDescripcion => ({
  tourId: "t1", proveedor: "freetour", operador: "Guías del Sur", titulo: "Free tour por el centro histórico de Lima",
  resumen: "Viví la historia de Lima en un paseo inolvidable por la Plaza de Armas.",
  descripcion: "<p>Recorremos la Plaza de Armas, la Catedral y el Convento de San Francisco con sus catacumbas.</p>",
  ciudad: "Lima", pais: "Perú", duracion: "2:30", calificacion: 4.83, numResenas: 1250,
  resenas: [{ rate: 5, title: "Excelente", content: "El guía explicó con humor la historia de cada balcón y nos recomendó dónde comer ceviche." }],
  ...o,
});
const ES = "Recorre la Plaza de Armas, la Catedral y San Francisco con un guía local que, según los viajeros, cuenta la historia con humor.";

describe("REQ-11519: reglas de la description propia", () => {
  it("REQ-11519: acepta un texto propio y rechaza gratis, precio, voseo, plataforma, operador, copia y cifras inventadas", () => {
    expect(problemasDescripcion(ES, "es", f())).toEqual([]);
    expect(problemasDescripcion(ES.replace("Recorre", "Recorré"), "es", f())).toContain("voseo");
    expect(problemasDescripcion(`${ES.slice(0, 90)} Es gratis.`, "es", f())).toContain("dice gratis");
    expect(problemasDescripcion(`${ES.slice(0, 100)} Desde $350 MXN.`, "es", f())).toContain("menciona precio o moneda");
    expect(problemasDescripcion(`${ES.slice(0, 100)} Reserva en Civitatis.`, "es", f())).toContain("nombra una plataforma o agencia");
    expect(problemasDescripcion(`${ES.slice(0, 100)} Con Guías del Sur.`, "es", f())).toContain("nombra al operador");
    expect(problemasDescripcion("Recorremos la Plaza de Armas, la Catedral y el Convento de San Francisco con sus catacumbas en Lima.", "es", f())).toContain("copia 8 palabras seguidas del proveedor");
    expect(problemasDescripcion(`${ES.slice(0, 100)} Dura 3 horas.`, "es", f()).join(" ")).toMatch(/cifras que no están en los datos: 3/);
    expect(problemasDescripcion(`${ES.slice(0, 100)} Dura 2.5 horas.`, "es", f())).toEqual([]);
    expect(problemasDescripcion("Corto.", "es", f()).join(" ")).toMatch(/largo/);
    expect(problemasDescripcion("Walk through Plaza de Armas and the Cathedral with a local guide who tells the story with humor, for free.", "en", f())).toContain("dice gratis");
    expect(problemasDescripcion("Entdecken Sie die Plaza de Armas und die Kathedrale mit einem lokalen Guide, kostenlos und mit viel Humor erklärt.", "de", f())).toContain("dice gratis");
  });

  it("REQ-11757: rechaza urgencia y adjetivos inflados, y el prompt pide al viajero como protagonista", () => {
    expect(problemasDescripcion(`${ES.slice(0, 100)} Última oportunidad.`, "es", f())).toContain("fuera de la guía: urgencia");
    expect(promptDescripcion(f())[0].content).toMatch(/El viajero es el protagonista/);
  });

  it("REQ-11519: de la respuesta de la IA guarda los idiomas válidos; sin español válido, ninguno", () => {
    const ok = JSON.stringify({ es: ES, en: "Walk through Plaza de Armas, the Cathedral and San Francisco with a local guide who, travelers say, tells history with humor.", pt: "Grátis", fr: "", de: ES, it: ES });
    const r = descripcionesValidas(`Aquí está: ${ok}`, f());
    expect(Object.keys(r.validas).sort()).toEqual(["de", "en", "es", "it"]);
    expect(r.rechazos.join(" ")).toMatch(/pt: .*dice gratis/);
    expect(descripcionesValidas(JSON.stringify({ es: "Viví Lima", en: ES }), f()).validas).toEqual({});
    expect(descripcionesValidas("sin json", f()).validas).toEqual({});
  });

  it("REQ-11519: el prompt pide texto propio con las reseñas, sin inventar, sin gratis y en los 6 idiomas", () => {
    const [sys, user] = promptDescripcion(f());
    expect(sys.content).toMatch(/no copies frases/);
    expect(sys.content).toMatch(/reseñas/);
    expect(sys.content).toMatch(/no inventes/);
    // REQ-11519 (revisión en producción, 18 dic): las primeras 22 empezaban todas con «Descubre»; se pide variar y concretar.
    expect(sys.content).toMatch(/No empieces con «Descubre»/);
    expect(sys.content).not.toMatch(/«descubre»/);
    expect(sys.content).toMatch(/"es", "en", "pt", "fr", "de", "it"/);
    const datos = JSON.parse(user.content);
    expect(datos).toMatchObject({ duracion: "2 h 30 min", calificacion: "4.8 de 5 (1250 reseñas)", ciudad: "Lima" });
    expect(datos.lo_que_dicen_las_resenas[0]).toMatch(/^5\/5: Excelente\. El guía/);
    expect(user.content).not.toContain("Guías del Sur");
  });

  it("REQ-11519: reseñas útiles, duración legible, huella estable y marca vacía", () => {
    expect((resenasUtiles([{ rate: 3, title: null, content: "corta" }, { rate: 4, title: null, content: "x".repeat(900) }])[0].content ?? "").length).toBeLessThanOrEqual(401);
    expect(duracionLegible("1:00")).toBe("1 h");
    expect(duracionLegible("0:45")).toBe("45 min");
    expect(huellaDescripcion(f())).toBe(huellaDescripcion(f()));
    expect(huellaDescripcion(f({ numResenas: 9 }))).not.toBe(huellaDescripcion(f()));
    expect(descripcionGuardada({ text: "" })).toBeNull();
    expect(descripcionGuardada({ text: ES })).toBe(ES);
    expect(fuenteDeFila({ id: "x", titulo: "" }, [])).toBeNull();
    expect(tocaCorrerDescripciones(new Date("2026-12-18T05:02:00Z"))).toBe(true);
    expect(tocaCorrerDescripciones(new Date("2026-12-18T05:01:00Z"))).toBe(false);
  });

  it("REQ-11519: el interruptor es la palabra «descripciones-propias» en LOCALE_URLS_ENABLED (encendido tras aplicar la 0050)", () => {
    expect(descripcionesEncendidas({ LOCALE_URLS_ENABLED: "true,traducir-viajes" })).toBe(false);
    expect(descripcionesEncendidas({ LOCALE_URLS_ENABLED: "true,traducir-viajes,descripciones-propias" })).toBe(true);
    // La lista de wrangler.jsonc también trae otras palabras (p. ej. «traducir-tours», REQ-11427): se lee el valor real.
    const valor = expandirWrangler(readFileSync("wrangler.jsonc", "utf8")).match(/"LOCALE_URLS_ENABLED": "([^"]*)"/)?.[1];
    expect(descripcionesEncendidas({ LOCALE_URLS_ENABLED: valor })).toBe(true);
  });
});

describe("REQ-11519: cron y lectura de la ficha", () => {
  const deps = (o: Partial<CronDescripcionesDeps> = {}) => {
    const guardados: unknown[][] = [];
    const d: CronDescripcionesDeps = {
      encendido: true, reloj: () => 0, ahora: () => "2026-12-18T05:00:00.000Z", tablaExiste: async () => true,
      pendientes: async () => ["t1", "t2"],
      fuente: async (id) => (id === "t1" ? { id, proveedor: "freetour", externalId: 7, operador: "Guías del Sur", titulo: f().titulo, resumen: f().resumen, descripcion: f().descripcion, ciudad: "Lima", pais: "Perú", duracion: "2:30", calificacion: 4.83, numResenas: 1250 } : { id, titulo: "" }),
      resenas: async () => f().resenas,
      ai: async () => JSON.stringify({ es: ES, en: "Walk through Plaza de Armas, the Cathedral and San Francisco with a local guide who, travelers say, tells history with humor." }),
      guardar: async (...a) => { guardados.push(a); },
      ...o,
    };
    return { d, guardados };
  };

  it("REQ-11519: guarda los idiomas válidos y marca vacía al que no tiene datos; apagado no lee nada", async () => {
    const { d, guardados } = deps();
    const r = await correrDescripciones(d);
    expect(r.guardados).toEqual([{ tourId: "t1", idiomas: ["es", "en"] }]);
    expect(r.sinPropia.map((x) => x.tourId)).toEqual(["t2"]);
    expect(guardados.map((g) => [g[0], g[1], g[2] === "" ? "(vacío)" : "texto"])).toEqual([["t1", "es", "texto"], ["t1", "en", "texto"], ["t2", "es", "(vacío)"]]);
    expect((await correrDescripciones({ ...d, encendido: false })).skipped).toBe(true);
    expect((await correrDescripciones({ ...d, tablaExiste: async () => false })).errores[0]).toMatch(/0050/);
  });

  it("REQ-11519: si la IA falla en un tour, sigue con el siguiente y lo reporta", async () => {
    const { d } = deps({ ai: async () => { throw new Error("1101"); } });
    const r = await correrDescripciones(d);
    expect(r.ok).toBe(false);
    expect(r.errores[0]).toMatch(/t1: 1101/);
  });

  it("REQ-11519: la ficha lee su description propia y, si no hay o falla, sigue con la de siempre", async () => {
    expect(await descripcionPropia("t1", "pt", async () => ({ text: "Texto propio." }))).toBe("Texto propio.");
    expect(await descripcionPropia("t1", "pt", async () => ({ text: "" }))).toBeNull();
    expect(await descripcionPropia("t1", "pt", async () => { throw new Error("no such table"); })).toBeNull();
    const page = readFileSync("src/app/destinos/[pais]/[ciudad]/[slug]/page.tsx", "utf8");
    expect(page).toContain("await descripcionPropia(r.tour.id, lang, leerD1)");
    expect(page).toContain("toMetadata(propia ? { ...meta, description: propia } : meta");
    expect(readFileSync("worker.ts", "utf8")).toContain('"https://internal/api/cron/descripciones"');
  });

  it("REQ-11519: la migración 0050 crea la tabla y el SQL del cron funciona en SQLite", () => {
    type Db = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => Record<string, unknown>[]; run: (...v: unknown[]) => unknown; get: (...v: unknown[]) => Record<string, unknown> | undefined } };
    const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };
    const d = new DatabaseSync(":memory:");
    d.exec(`CREATE TABLE "Tour"("id" TEXT PRIMARY KEY, "providerId" TEXT, "externalId" INTEGER, "providerTitle" TEXT, "duration" TEXT, "rating" REAL, "reviewsNumber" INTEGER, "isActive" INTEGER, "cityId" INTEGER, "countryId" INTEGER);
      CREATE TABLE "City"("id" INTEGER PRIMARY KEY, "countryId" INTEGER, "translations" JSONB); CREATE TABLE "Country"("id" INTEGER PRIMARY KEY, "code" TEXT, "translations" JSONB);
      CREATE TABLE "TourTranslation"("tourId" TEXT, "language" TEXT, "title" TEXT, "brief" TEXT, "description" TEXT);
      CREATE TABLE "Review"("id" INTEGER PRIMARY KEY, "tourExternalId" INTEGER, "rate" REAL, "title" TEXT, "content" TEXT, "addedAt" TEXT);
      INSERT INTO "City" VALUES (1, 1, '{"en":"Lima","es":"Lima"}'); INSERT INTO "Country" VALUES (1, 'PE', '{"en":"Peru","es":"Perú"}');
      INSERT INTO "Tour" VALUES ('a', 'freetour', 7, 'Op', '2:00', 4.8, 10, 1, 1, 1), ('b', 'tangol', 8, 'Op', '1:00', 4.5, 99, 1, 1, 1), ('c', 'tangol', 9, 'Op', '1:00', 4.5, 500, 0, 1, 1);
      INSERT INTO "TourTranslation" VALUES ('a', 'es', 'Tour A', 'Resumen', '<p>Desc</p>');
      INSERT INTO "Review" VALUES (1, 7, 5, 'Bien', 'Muy buen guía y buen ritmo', '2026-12-01');`);
    expect(d.prepare(SQL_TABLA_EXISTE).all()[0].n).toBe(0);
    d.exec(readFileSync("migrations/0050_tour_descripcion_propia.sql", "utf8"));
    expect(d.prepare(SQL_TABLA_EXISTE).all()[0].n).toBe(1);
    expect(d.prepare(SQL_PENDIENTES).all(5).map((r) => r.id)).toEqual(["b", "a"]);
    expect(d.prepare(SQL_FUENTE).all("a")[0]).toMatchObject({ titulo: "Tour A", ciudad: "Lima", pais: "Perú", proveedor: "freetour", externalId: 7 });
    expect(d.prepare(SQL_RESENAS).all(7)).toHaveLength(1);
    d.prepare(SQL_GUARDAR).run("b", "es", "", "rechazo2:es: largo 200", "2026-12-18"); // REQ-11590: marca con motivo
    d.prepare(SQL_GUARDAR).run("a", "es", "Uno", "h", "2026-12-18");
    d.prepare(SQL_GUARDAR).run("a", "es", "Dos", "h2", "2026-12-18");
    expect(d.prepare(SQL_LEER).get("a", "es")).toEqual({ text: "Dos" });
    expect(d.prepare(SQL_PENDIENTES).all(5)).toEqual([]);
  });
});
