import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

type Db = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => unknown[]; run: (...v: unknown[]) => unknown } };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };
const SQL = readFileSync("migrations/0041_reserva_solicitud.sql", "utf8");

function dbAntes() {
  const d = new DatabaseSync(":memory:");
  d.exec(`CREATE TABLE "Proveedor"("id" TEXT PRIMARY KEY, "nombre" TEXT NOT NULL, "idioma" TEXT NOT NULL DEFAULT 'es')`);
  d.prepare(`INSERT INTO "Proveedor" ("id", "nombre") VALUES ('exotic-escapes', 'Exotic Escapes')`).run();
  return d;
}

describe("REQ-11253 migración 0041: config de reserva en Proveedor y tabla ReservaSolicitud", () => {
  it("REQ-11253: los proveedores existentes quedan apagados y sin cobro automático; los modos y canales se validan", () => {
    const d = dbAntes();
    d.exec(SQL);
    const p = d.prepare(`SELECT "reservaModo","aprobadasPrevias","cobroAuto","copiasReservas","datosObligatorios","plazoHoras","canalReserva","correoReservas" FROM "Proveedor"`).all()[0];
    expect(p).toEqual({ reservaModo: "apagado", aprobadasPrevias: 0, cobroAuto: 0, copiasReservas: "[]", datosObligatorios: "[]", plazoHoras: null, canalReserva: null, correoReservas: null });
    expect(() => d.prepare(`UPDATE "Proveedor" SET "reservaModo"='borrador'`).run()).toThrow();
    expect(() => d.prepare(`UPDATE "Proveedor" SET "canalReserva"='whatsapp'`).run()).toThrow();
    expect(() => d.prepare(`UPDATE "Proveedor" SET "cobroAuto"=2`).run()).toThrow();
    d.prepare(`UPDATE "Proveedor" SET "canalReserva"='correo', "reservaModo"='aprobacion'`).run();
  });

  it("REQ-11253: ReservaSolicitud nace en 'pendiente_aprobacion', rechaza estados raros y la tabla se puede volver a crear", () => {
    const d = dbAntes();
    d.exec(SQL);
    d.prepare(`INSERT INTO "ReservaSolicitud" ("id","ref","proveedorId","createdAt","updatedAt") VALUES ('s1','TP-ABC','exotic-escapes','x','x')`).run();
    const s = d.prepare(`SELECT "estado","recordatorios","detalle","tokenHash" FROM "ReservaSolicitud"`).all()[0];
    expect(s).toEqual({ estado: "pendiente_aprobacion", recordatorios: 0, detalle: "{}", tokenHash: null });
    for (const e of ["enviada", "recordada", "confirmada", "rechazada", "vencida", "revision"]) d.prepare(`UPDATE "ReservaSolicitud" SET "estado"='${e}'`).run();
    expect(() => d.prepare(`UPDATE "ReservaSolicitud" SET "estado"='cobrada'`).run()).toThrow();
    // la parte de la tabla es idempotente (las columnas ALTER no se repiten: la migración corre una sola vez)
    const tabla = SQL.slice(SQL.indexOf("CREATE TABLE"));
    expect(() => d.exec(tabla)).not.toThrow();
    expect((d.prepare(`SELECT COUNT(*) AS n FROM "ReservaSolicitud"`).all()[0] as { n: number }).n).toBe(1);
  });

  it("REQ-11290: saludo, contacto y trato por proveedor; el trato nace en usted y solo acepta tu/usted", () => {
    const d = dbAntes();
    d.exec(SQL);
    const p = d.prepare(`SELECT "contactoReservas","saludo","trato","idioma" FROM "Proveedor"`).all()[0];
    expect(p).toEqual({ contactoReservas: null, saludo: null, trato: "usted", idioma: "es" });
    d.prepare(`UPDATE "Proveedor" SET "saludo"='Dear Priya,', "contactoReservas"='Priya Chauhan', "trato"='tu'`).run();
    expect(() => d.prepare(`UPDATE "Proveedor" SET "trato"='vos'`).run()).toThrow();
  });

  it("REQ-11303: fuenteReserva y terminosReserva nacen en NULL (sin fuente = config inválida) y solo aceptan JSON", () => {
    const d = dbAntes();
    d.exec(SQL);
    expect(d.prepare(`SELECT "fuenteReserva","terminosReserva" FROM "Proveedor"`).all()[0]).toEqual({ fuenteReserva: null, terminosReserva: null });
    d.prepare(`UPDATE "Proveedor" SET "fuenteReserva"='{"tipo":"terminos"}', "terminosReserva"='{"pago":"prepago"}'`).run();
    expect(() => d.prepare(`UPDATE "Proveedor" SET "fuenteReserva"='{roto'`).run()).toThrow();
    expect(() => d.prepare(`UPDATE "Proveedor" SET "terminosReserva"='no es json'`).run()).toThrow();
  });

  it("REQ-11253: la migración no guarda montos, netos ni cuentas", () => {
    expect(SQL).not.toMatch(/"(neto|comision|monto|precio|cuenta|clabe|iban)/i);
  });
});
