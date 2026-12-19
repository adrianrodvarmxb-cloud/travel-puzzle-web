// REQ-11234: aviso al PO por WhatsApp a sus dos números y por correo (Adri + Claudia).
import { describe, expect, it } from "vitest";
import { avisarAlPO } from "./aviso-po";

describe("REQ-11234: cada aviso al PO sale por todos los canales", () => {
  it("REQ-11234: WhatsApp a cada número del PO y además correo (ya no solo como respaldo)", async () => {
    const wa: string[] = [], mails: string[] = [];
    const r = await avisarAlPO("A", "T", { numeros: ["5216184486729", "5216181129459"], whatsapp: async (n) => { wa.push(n); }, correo: async (a) => { mails.push(a); } });
    expect(wa).toEqual(["5216184486729", "5216181129459"]);
    expect(mails).toEqual(["A"]);
    expect(r).toEqual({ whatsapp: 2, correo: true });
  });
  it("REQ-11234: un número que rebota no detiene al otro ni al correo", async () => {
    const logs: string[] = [];
    const r = await avisarAlPO("A", "T", { numeros: ["1", "2"], whatsapp: async (n) => { if (n === "1") throw new Error("403"); }, correo: async () => {}, log: (m) => logs.push(m) });
    expect(r).toEqual({ whatsapp: 1, correo: true });
    expect(logs[0]).toContain("1 de 2");
  });
  it("REQ-11234: sin puente solo correo; si fallan todos los canales, lanza error", async () => {
    expect(await avisarAlPO("A", "T", { numeros: ["1"], correo: async () => {} })).toEqual({ whatsapp: 0, correo: true });
    await expect(avisarAlPO("A", "T", { numeros: ["1"], whatsapp: async () => { throw new Error("x"); }, correo: async () => { throw new Error("y"); } })).rejects.toThrow("ningún canal");
  });
});

describe("REQ-11671: WhatsApp corto, correo con detalle", () => {
  it("REQ-11671: con textoWa, el WhatsApp lleva el resumen y el correo el texto completo", async () => {
    const wa: string[] = [], mails: string[] = [];
    await avisarAlPO("A", "detalle largo", { numeros: ["1"], whatsapp: async (_n, t) => { wa.push(t); }, correo: async (_a, t) => { mails.push(t); } }, [{ titulo: "Ver estado", comando: "estado X" }], "corto");
    expect(wa).toEqual(["corto"]);
    expect(mails).toEqual(["detalle largo"]);
  });
});
