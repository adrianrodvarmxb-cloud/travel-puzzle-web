import { describe, expect, it } from "vitest";
import { recordarPagosApi } from "./pago-api";

const run = async (env: Record<string, string>, ahora: string) => {
  const po: string[] = []; const leidas: string[] = [];
  const r = await recordarPagosApi({ env, ahora: new Date(ahora), avisarPO: async (a, t) => { po.push(`${a}\n${t}`); },
    confirmadas: async (provider, desde, hasta) => { leidas.push(`${provider} ${desde} ${hasta}`); return [{ ref: "TP-1", supplierReference: "X-9" }]; } });
  return { po, leidas, r };
};
const MARTES = "2027-01-05T10:30:00Z", LUNES = "2027-01-04T15:30:00Z";

describe("REQ-11923: pago a Extime y Big Bus por API, dos vías apagadas", () => {
  it("REQ-11923: sin modo no lee la base ni avisa", async () => {
    const x = await run({}, LUNES);
    expect(x.leidas).toEqual([]);
    expect(x.po).toEqual([]);
  });

  it("REQ-11923: con tarjeta avisa lo confirmado en la hora cerrada, en 24 h y sin pagar sin firma", async () => {
    const x = await run({ PAGO_EXTIME_MODO: "tarjeta" }, MARTES);
    expect(x.leidas).toEqual(["extime-tourcms 2027-01-05 09:00:00 2027-01-05 10:00:00"]);
    expect(x.po).toHaveLength(1);
    expect(x.po[0]).toMatch(/24 horas/);
    expect(x.po[0]).toMatch(/convenio firmado/);
    expect((await run({ PAGO_EXTIME_MODO: "tarjeta" }, LUNES)).po[1]).toMatch(/repaso semanal/);
  });

  it("REQ-11923: semanal solo el lunes a las 9:00 CDMX, con los 7 días y el tope de Extime", async () => {
    expect((await run({ PAGO_EXTIME_MODO: "semanal", PAGO_BIGBUS_MODO: "semanal" }, MARTES)).po).toEqual([]);
    const x = await run({ PAGO_EXTIME_MODO: "semanal", PAGO_BIGBUS_MODO: "semanal" }, LUNES);
    expect(x.leidas[0]).toBe("extime-tourcms 2026-12-28 15:00:00 2027-01-04 15:00:00");
    expect(x.po).toHaveLength(2);
    expect(x.po[0]).toMatch(/1 000 €/);
    expect(x.po[1]).not.toMatch(/1 000/);
  });
});
