import { describe, expect, it } from "vitest";
import { createReservasRepo } from "./repo";
import { activarCobroAuto, dbDePrueba, sembrar } from "./prueba-db";
const conConvenioDePrueba = () => true;
import { CONFIG_RESERVA_INICIAL } from "./lib/config-inicial";
import { ConfigReservaSchema } from "./lib/config";
import { listoParaCobroAuto } from "./lib/ficha-reserva";

const montar = () => { const { db, sql } = dbDePrueba(); sembrar(sql, { reservaModo: "directo" }); return { sql, repo: createReservasRepo(db, { candado: conConvenioDePrueba }) }; };

describe("REQ-11664: el cobro automático exige la ficha lista del convenio firmado", () => {
  it("REQ-11664: cobroAuto=1 con fuente «correo acordado» no cobra solo", async () => {
    const t = montar();
    t.sql.prepare(`UPDATE "Proveedor" SET "cobroAuto"=1`).run();
    expect(await t.repo.cobroAuto("exotic-escapes")).toBe(false);
  });

  it("REQ-11664: cobroAuto=1 con convenio firmado, plazo y tramos sí cobra solo", async () => {
    const t = montar();
    activarCobroAuto(t.sql);
    expect(await t.repo.cobroAuto("exotic-escapes")).toBe(true);
  });

  it("REQ-11664: cobroAuto=1 con convenio firmado pero sin plazo no cobra solo", async () => {
    const t = montar();
    activarCobroAuto(t.sql);
    t.sql.prepare(`UPDATE "Proveedor" SET "plazoHoras"=NULL`).run();
    expect(await t.repo.cobroAuto("exotic-escapes")).toBe(false);
  });

  it("REQ-11664: la ficha de Fantástica China (v6 + 24 h del gate A) ya está lista para el cobro automático", () => {
    const fc = ConfigReservaSchema.parse(CONFIG_RESERVA_INICIAL.find((c) => c.proveedorId === "fantastica-china"));
    expect(fc.plazoHoras).toBe(24);
    expect(listoParaCobroAuto(fc)).toEqual({ ok: true, motivos: [] });
  });
});
