import { describe, it, expect } from "vitest";
import { leerSalidas } from "./salidas";
import { TARIFAS_PRODUCCION } from "./fixtures";

const resp = (rates: object[]) => ({ status: "successful", data: { rates } });
const tarifa = (date: string, extra: object = {}) => ({ date, hour: null, pax_available: "3", prices: { adult: 100 }, currency: "£", ...extra });

describe("REQ-12460: salidas y precio en vivo para reservar", () => {
  it("REQ-12460: solo salidas con lugares, con su precio público y sin netos", () => {
    const salidas = leerSalidas(TARIFAS_PRODUCCION, { ahora: new Date("2027-01-01T00:00:00Z"), corteHoras: 72 });
    expect(salidas).toEqual([{ fecha: "2027-03-08", hora: null, lugares: 12, precios: { adult: 100, child: 80 }, moneda: "GBP" }]);
    expect(JSON.stringify(salidas)).not.toContain("net");
  });
  it("REQ-12460: fuera lo pasado, lo que ya no alcanza el corte, sin moneda conocida o con precio en cero, ordenado", () => {
    const rates = [tarifa("2027-05-02"), tarifa("2027-05-01"), tarifa("2027-04-02"), tarifa("2027-06-01", { currency: "¥" }), tarifa("2027-06-02", { prices: { adult: 0 } }), { date: "roto" }];
    const salidas = leerSalidas(resp(rates), { ahora: new Date("2027-04-01T00:00:00Z"), corteHoras: 72 });
    expect(salidas.map((s) => s.fecha)).toEqual(["2027-05-01", "2027-05-02"]);
    expect(leerSalidas({ status: "failed" }, { ahora: new Date(), corteHoras: 0 })).toEqual([]);
  });
});
