import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

type Db = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => unknown[]; run: (...v: unknown[]) => unknown } };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };
const SQL = readFileSync("migrations/0044_lista_espera.sql", "utf8");

const COLS = `"id","proveedor","producto","fecha","hora","titulo","adultos","nombre","email","whatsapp","createdAt","updatedAt"`;
function db() {
  const d = new DatabaseSync(":memory:");
  d.exec(SQL);
  return d;
}
const ins = (d: Db, id: string, o: Partial<Record<string, unknown>> = {}) => {
  const v = { proveedor: "freetour", producto: "123", fecha: "2027-01-20", hora: "10:00", titulo: "Tour", adultos: 2, nombre: "Ana", email: "ana@x.mx", whatsapp: "5215555555555", ...o };
  d.prepare(`INSERT INTO "WaitlistEntry" (${COLS}) VALUES (?,?,?,?,?,?,?,?,?,?,'x','x')`)
    .run(id, v.proveedor, v.producto, v.fecha, v.hora, v.titulo, v.adultos, v.nombre, v.email, v.whatsapp);
};

describe("REQ-11407 migración 0044: tabla WaitlistEntry de la lista de espera (REQ-11165)", () => {
  it("REQ-11407: la fila nace esperando, sin oferta, sin avisos y con 0 ofertas", () => {
    const d = db();
    ins(d, "w1");
    expect(d.prepare(`SELECT "estado","expiresAt","tokenHash","ofertas","avisos","extra","menores","idioma" FROM "WaitlistEntry"`).all()[0])
      .toEqual({ estado: "waiting", expiresAt: null, tokenHash: null, ofertas: 0, avisos: "[]", extra: "{}", menores: 0, idioma: "es" });
  });

  it("REQ-11407: rechaza estados, proveedores, fechas, horas y personas fuera de regla, y exige correo o WhatsApp", () => {
    const d = db();
    ins(d, "w1");
    for (const s of ["offered", "expired", "paid", "cancelled", "waiting"]) d.prepare(`UPDATE "WaitlistEntry" SET "estado"='${s}'`).run();
    expect(() => d.prepare(`UPDATE "WaitlistEntry" SET "estado"='cobrada'`).run()).toThrow();
    expect(() => ins(d, "w2", { proveedor: "viator" })).toThrow();
    expect(() => ins(d, "w3", { fecha: "20/01/2027" })).toThrow();
    expect(() => ins(d, "w4", { hora: "10am" })).toThrow();
    expect(() => ins(d, "w5", { adultos: 0 })).toThrow();
    expect(() => ins(d, "w6", { adultos: 21 })).toThrow();
    expect(() => ins(d, "w7", { email: null, whatsapp: null })).toThrow();
    expect(() => ins(d, "w8", { whatsapp: "+52 555" })).toThrow();
    expect(() => d.prepare(`UPDATE "WaitlistEntry" SET "avisos"='no-json'`).run()).toThrow();
    expect(() => d.prepare(`UPDATE "WaitlistEntry" SET "extra"='{malo'`).run()).toThrow();
    ins(d, "w9", { email: null, hora: null }); // solo WhatsApp y sin hora: vale
  });

  it("REQ-11407: el mismo correo no se anota dos veces en la misma fecha mientras espera; vencida o cancelada sí puede volver", () => {
    const d = db();
    ins(d, "w1");
    expect(() => ins(d, "w2", { email: "ANA@x.mx" })).toThrow();
    ins(d, "w3", { hora: "12:00" });
    d.prepare(`UPDATE "WaitlistEntry" SET "estado"='expired' WHERE "id"='w1'`).run();
    ins(d, "w4");
    expect((d.prepare(`SELECT COUNT(*) AS n FROM "WaitlistEntry"`).all()[0] as { n: number }).n).toBe(3);
  });

  it("REQ-11407: la migración se puede volver a correr sin tocar lo que ya hay", () => {
    const d = db();
    ins(d, "w1");
    expect(() => d.exec(SQL)).not.toThrow();
    expect((d.prepare(`SELECT COUNT(*) AS n FROM "WaitlistEntry"`).all()[0] as { n: number }).n).toBe(1);
  });
});
