// REQ-11702: corrida del cron de descripciones largas. npx vitest run src/seo/descripcion-larga-cron.test.ts
import { describe, expect, it } from "vitest";
import { correrLargas, MAX_TOURS_LARGA, type CronLargasDeps } from "./descripcion-larga-cron";
import { descripcionLarga } from "./descripcion-larga-ficha";
import { tocaCorrerLargas, SQL_LEER_LARGA } from "./lib/descripcion-larga";
import type { ResenaFuente } from "./lib/descripcion-propia";

const RESENAS: ResenaFuente[] = [
  { rate: 5, title: "Excelente", content: "El guía explicó con humor la historia de cada balcón y nos recomendó dónde comer ceviche." },
  { rate: 5, title: null, content: "Muy buen ritmo, paradas cortas y mucha información sobre la Catedral y las catacumbas." },
  { rate: 4, title: "Bien", content: "Interesante pero hacía mucho calor al mediodía, lleven agua y gorra para el recorrido." },
];
const FILA = { id: "t1", proveedor: "freetour", externalId: 77, operador: "Guías del Sur", titulo: "Free tour por el centro histórico de Lima",
  resumen: "Un paseo por la Plaza de Armas.", descripcion: "<p>Recorremos la Plaza de Armas, la Catedral y el Convento de San Francisco con sus catacumbas.</p>",
  ciudad: "Lima", pais: "Perú", duracion: "2:30", calificacion: 4.83, numResenas: 1250 };
const ES = [
  "Este paseo a pie por el centro histórico de Lima pasa por la Catedral, la Plaza de Armas y el convento de San Francisco, donde se visitan sus catacumbas. Dura unas 2 h 30 min y se hace con un guía local.",
  "Según 3 reseñas, los viajeros destacan el humor del guía al contar la historia de los balcones, el buen ritmo con paradas cortas y las recomendaciones para comer al terminar. También aconsejan llevar agua y gorra, porque al mediodía el sol pega fuerte en las plazas.",
  "Es una buena primera visita para ubicarte en la ciudad antes de recorrerla por tu cuenta.",
].join("\n\n");

function deps(x: Partial<Omit<CronLargasDeps, "resenas">> & { respuesta?: string; fila?: Record<string, unknown> | null; resenas?: ResenaFuente[] } = {}) {
  const { respuesta, fila, resenas, ...o } = x;
  const guardados: [string, string, string][] = [];
  let t = 0;
  const d: CronLargasDeps = {
    encendido: true,
    reloj: () => t++,
    ahora: () => "2026-12-20T19:00:00.000Z",
    tablaExiste: async () => true,
    pendientes: async (n) => ["t1"].slice(0, n),
    fuente: async () => (fila === undefined ? FILA : fila),
    resenas: async () => resenas ?? RESENAS,
    ai: async () => respuesta ?? JSON.stringify({ es: ES }),
    guardar: async (id, l, x) => { guardados.push([id, l, x]); },
    ...o,
  };
  return { d, guardados };
}

describe("REQ-11702: cron de descripciones largas", () => {
  it("REQ-11702: apagado o sin tabla no hace nada", async () => {
    expect((await correrLargas(deps({ encendido: false }).d)).skipped).toBe(true);
    const r = await correrLargas(deps({ tablaExiste: async () => false }).d);
    expect(r.skipped).toBe(true);
    expect(r.errores.join(" ")).toMatch(/TourDescripcionLarga/);
  });

  it("REQ-11702: guarda el español válido y pide máximo MAX_TOURS_LARGA tours por corrida", async () => {
    const { d, guardados } = deps();
    const r = await correrLargas(d);
    expect(r.guardados).toEqual([{ tourId: "t1", idiomas: ["es"] }]);
    expect(guardados).toEqual([["t1", "es", ES]]);
    let pedidos = 0;
    await correrLargas(deps({ pendientes: async (n) => { pedidos = n; return []; } }).d);
    expect(pedidos).toBe(MAX_TOURS_LARGA);
  });

  it("REQ-11702: sin reseñas suficientes no llama a la IA y deja la marca vacía (la ficha sigue con la del proveedor)", async () => {
    let llamadas = 0;
    const { d, guardados } = deps({ resenas: RESENAS.slice(0, 1), ai: async () => { llamadas++; return "{}"; } });
    const r = await correrLargas(d);
    expect(llamadas).toBe(0);
    expect(guardados).toEqual([["t1", "es", ""]]);
    expect(r.sinLarga[0].motivo).toMatch(/menos de 3 reseñas/);
  });

  it("REQ-11702: un tour de un proveedor sin permiso no lee reseñas ni llama a la IA", async () => {
    let leidas = 0;
    let llamadas = 0;
    const { d } = deps({ fila: { ...FILA, proveedor: "tangol" }, resenas: RESENAS, ai: async () => { llamadas++; return "{}"; } });
    d.resenas = async () => { leidas++; return RESENAS; };
    const r = await correrLargas(d);
    expect(leidas).toBe(0);
    expect(llamadas).toBe(0);
    expect(r.sinLarga[0].motivo).toMatch(/sin permiso escrito/);
  });

  it("REQ-11702: si el español no pasa las reglas, guarda la marca vacía con el motivo", async () => {
    const { d, guardados } = deps({ respuesta: JSON.stringify({ es: "Corto" }) });
    const r = await correrLargas(d);
    expect(guardados).toEqual([["t1", "es", ""]]);
    expect(r.sinLarga[0].motivo).toMatch(/largo/);
  });

  it("REQ-11702: la ficha lee la descripción larga; marca vacía, falla o bandera apagada = la del proveedor", async () => {
    const leer = async (sql: string) => (sql === SQL_LEER_LARGA ? { text: ES } : null);
    expect(await descripcionLarga("t1", "es", leer, true)).toBe(ES);
    expect(await descripcionLarga("t1", "es", leer, false)).toBeNull();
    expect(await descripcionLarga("t1", "es", async () => ({ text: "" }), true)).toBeNull();
    expect(await descripcionLarga("t1", "es", async () => { throw new Error("no such table"); }, true)).toBeNull();
  });

  it("REQ-11702: corre en los minutos 3, 6, 9… sin el 0 ni el 30", () => {
    const en = (m: number) => tocaCorrerLargas(new Date(Date.UTC(2026, 11, 20, 10, m)));
    expect([0, 1, 2, 3, 6, 30, 33].map(en)).toEqual([false, false, false, true, true, false, true]);
  });
});
