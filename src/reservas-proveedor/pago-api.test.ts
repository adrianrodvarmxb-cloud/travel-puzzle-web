import { describe, expect, it } from "vitest";
import { recordarPagosApi, type DepsPagoApi } from "./pago-api";
import { porPagarTourcms } from "@/tourcms/api";

const run = async (env: Record<string, string>, ahora: string, saldo: DepsPagoApi["saldo"] = async () => ({ monto: 100.5, moneda: "EUR", vence: "2027-01-20" })) => {
  const po: string[] = []; const leidas: string[] = [];
  const r = await recordarPagosApi({ env, ahora: new Date(ahora), avisarPO: async (a, t) => { po.push(`${a}\n${t}`); },
    confirmadas: async (provider, desde, hasta) => { leidas.push(`${provider} ${desde} ${hasta}`); return [{ ref: "TP-1", uuid: "u1", supplierReference: "X-9" }]; }, saldo });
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

  it("REQ-11924: el monto y el vencimiento salen de la reserva por API; cancelada no se paga; sin monto no se esconde", async () => {
    const env = { PAGO_EXTIME_MODO: "semanal" };
    expect((await run(env, LUNES)).po[0]).toMatch(/TP-1 \(Extime: X-9\): 100\.50 EUR, vence 2027-01-20\nTotal según la API: 100\.50 EUR\./);
    expect((await run(env, LUNES, async () => "cancelada")).po).toEqual([]);
    expect((await run(env, LUNES, async () => { throw new Error("caída"); })).po[0]).toMatch(/TP-1.*monto no disponible/);
  });

  it("REQ-11924: en TourCMS solo cuenta el saldo a cargo del agente", () => {
    expect(porPagarTourcms({ balance_owed_by: "A", balance: "172.26", sale_currency: "EUR", balance_due: "2027-02-01" })).toEqual({ monto: 172.26, moneda: "EUR", vence: "2027-02-01" });
    expect(porPagarTourcms({ balance_owed_by: "C", balance: "198", sale_currency: "EUR" })).toBeNull();
  });
});
