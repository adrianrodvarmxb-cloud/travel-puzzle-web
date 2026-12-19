import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

type Db = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => unknown[]; run: (...v: unknown[]) => unknown } };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };
const S44 = readFileSync("migrations/0044_lista_espera.sql", "utf8");
const S53 = readFileSync("migrations/0053_lista_espera_idiomas.sql", "utf8");

const ins = (d: Db, id: string, idioma: string, email = `${id}@x.mx`) =>
  d.prepare(`INSERT INTO "WaitlistEntry" ("id","proveedor","producto","fecha","titulo","idioma","adultos","nombre","email","createdAt","updatedAt") VALUES (?,'freetour','1','2027-01-20','Tour',?,2,'Ana',?,'x','x')`).run(id, idioma, email);

describe("REQ-11673: migración 0053, lista de espera en los 6 idiomas", () => {
  it("REQ-11673: conserva todas las filas y columnas de antes", () => {
    const d = new DatabaseSync(":memory:");
    d.exec(S44);
    ins(d, "w1", "es");
    d.exec(`UPDATE "WaitlistEntry" SET "estado"='offered',"ofertas"=1,"tokenHash"='h',"avisos"='[{"canal":"correo"}]' WHERE "id"='w1'`);
    ins(d, "w2", "en");
    const antes = d.prepare(`SELECT * FROM "WaitlistEntry" ORDER BY "id"`).all();
    d.exec(S53);
    expect(d.prepare(`SELECT * FROM "WaitlistEntry" ORDER BY "id"`).all()).toEqual(antes);
  });

  it("REQ-11673: acepta pt, fr, de e it y sigue rechazando otros idiomas", () => {
    const d = new DatabaseSync(":memory:");
    d.exec(S44);
    d.exec(S53);
    for (const l of ["pt", "fr", "de", "it"]) ins(d, `w-${l}`, l);
    expect(() => ins(d, "w-zh", "zh")).toThrow();
  });

  it("REQ-11673: vuelve a crear los índices, incluida la regla de una sola espera por correo y fecha", () => {
    const d = new DatabaseSync(":memory:");
    d.exec(S44);
    d.exec(S53);
    const idx = (d.prepare(`SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='WaitlistEntry' AND name NOT LIKE 'sqlite_%' ORDER BY name`).all() as { name: string }[]).map((r) => r.name);
    expect(idx).toEqual(["WaitlistEntry_baja", "WaitlistEntry_ronda", "WaitlistEntry_token", "WaitlistEntry_unica"]);
    ins(d, "a", "pt", "ana@x.mx");
    expect(() => ins(d, "b", "fr", "ANA@x.mx")).toThrow();
  });
});
