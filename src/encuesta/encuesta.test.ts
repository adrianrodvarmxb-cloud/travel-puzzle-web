import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { elegir, envioSchema, faltantes, PASOS, PREGUNTAS, termina, type Respuestas } from "./lib/preguntas";
import { guardarRespuesta } from "./guardar";
import { limitPost } from "@/ops/lib/limite-post";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => { exec(s: string): void; prepare(s: string): { all(...v: unknown[]): unknown[]; run(...v: unknown[]): unknown } } };
const ID = "3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90";
const buenas: Respuestas = Object.fromEntries(PREGUNTAS.map((p) => [p.id, [p.opciones.find((o) => !o.termina)!.id]]));
const envio = (r: Record<string, unknown> = {}, extra = {}) => ({ id: ID, origen: "instagram", respuestas: { ...buenas, ...r }, ...extra });

describe("REQ-11905 encuesta de viajes 2027", () => {
  it("REQ-11905: diez preguntas en tres pasos, con 32 estados y sin opciones repetidas", () => {
    expect(PASOS).toHaveLength(3);
    expect(PREGUNTAS).toHaveLength(10);
    expect(PREGUNTAS.find((p) => p.id === "estado")!.opciones).toHaveLength(32);
    for (const p of PREGUNTAS) expect(new Set(p.opciones.map((o) => o.id)).size).toBe(p.opciones.length);
  });

  it("REQ-11905: ninguna pregunta pide datos personales", () => {
    expect(PREGUNTAS.map((p) => p.texto).join(" ")).not.toMatch(/nombre|correo|tel[eé]fono|whatsapp/i);
  });

  it("REQ-11905: acepta una respuesta completa y rechaza la que falta, sobra, se repite o no existe", () => {
    expect(envioSchema.safeParse(envio()).success).toBe(true);
    expect(envioSchema.safeParse(envio({ freno: [] })).success).toBe(false);
    expect(envioSchema.safeParse(envio({ destinos: ["mexico", "europa", "asia", "oceania"] })).success).toBe(false);
    expect(envioSchema.safeParse(envio({ destinos: ["asia", "asia"] })).success).toBe(false);
    expect(envioSchema.safeParse(envio({ freno: ["otro"] })).success).toBe(false);
    expect(envioSchema.safeParse(envio({ correo: ["a@b.mx"] })).success).toBe(false);
    expect(envioSchema.safeParse(envio({}, { id: "1" })).success).toBe(false);
  });

  it("REQ-11905: un menor o quien vive fuera de México termina y la API no lo guarda", () => {
    expect(termina({ edad: ["menor"] })).toBe(true);
    expect(termina({ pais: ["no"] })).toBe(true);
    expect(termina(buenas)).toBe(false);
    expect(envioSchema.safeParse(envio({ edad: ["menor"] })).success).toBe(false);
    expect(envioSchema.safeParse(envio({ pais: ["no"] })).success).toBe(false);
  });

  it("REQ-11905: un origen raro se guarda como «directo»", () => {
    expect(envioSchema.parse(envio({}, { origen: "<script>" })).origen).toBe("directo");
    expect(envioSchema.parse(envio({}, { origen: undefined })).origen).toBe("directo");
  });

  it("REQ-11905: elegir respeta el máximo, quita al volver a tocar y reemplaza si solo cabe una", () => {
    const tres = PREGUNTAS.find((p) => p.id === "destinos")!, una = PREGUNTAS.find((p) => p.id === "freno")!;
    expect(elegir(tres, ["asia", "europa", "mexico"], "oceania")).toEqual(["asia", "europa", "mexico"]);
    expect(elegir(tres, ["asia", "europa"], "asia")).toEqual(["europa"]);
    expect(elegir(tres, ["asia", "europa"], "aun-no-se")).toEqual(["aun-no-se"]);
    expect(elegir(tres, ["aun-no-se"], "asia")).toEqual(["asia"]);
    expect(envioSchema.safeParse(envio({ destinos: ["asia", "aun-no-se"] })).success).toBe(false);
    expect(elegir(una, ["el-idioma"], "el-precio-total")).toEqual(["el-precio-total"]);
  });

  it("REQ-11905: faltantes dice qué preguntas del paso no se contestaron", () => {
    expect(faltantes(0, { pais: ["si"] })).toEqual(["edad", "estado"]);
    expect(faltantes(2, buenas)).toEqual([]);
  });

  it("REQ-11905: guarda en la migración 0061 y un reintento con el mismo id no duplica", async () => {
    const d = new DatabaseSync(":memory:");
    d.exec(readFileSync("migrations/0061_encuesta.sql", "utf8"));
    const db = { run: async (sql: string, ...v: unknown[]) => d.prepare(sql).run(...v) };
    const e = envioSchema.parse(envio());
    await guardarRespuesta(db, e, "2027-01-02T00:00:00.000Z");
    await guardarRespuesta(db, e, "2027-01-02T00:01:00.000Z");
    const filas = d.prepare(`SELECT * FROM "EncuestaRespuesta"`).all() as { respuestas: string; origen: string }[];
    expect(filas).toHaveLength(1);
    expect(JSON.parse(filas[0].respuestas)).toEqual(buenas);
    expect(filas[0].origen).toBe("instagram");
  });

  it("REQ-11905: la API entra en el tope de envíos por IP", async () => {
    const r = await limitPost(new Request("https://x.mx/api/encuesta", { method: "POST", headers: { "cf-connecting-ip": "1.1.1.1" } }), { limit: async () => ({ success: false }) });
    expect(r?.status).toBe(429);
  });
});
