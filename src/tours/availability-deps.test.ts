// REQ-10960: el calendario de la ficha pide las tarifas de Tangol igual que el sync y la página de reserva. npx vitest run src/tours/availability-deps.test.ts
import { describe, expect, it, vi } from "vitest";
import { availabilityDeps } from "./availability-deps";

const env = { TANGOL_ENABLED: "true", GATEWAY_URL: "https://pasarela.example/", GATEWAY_SECRET: "x" };
const respuesta = { TourId: 2490, ListTourOption: [], ListTourRate: [], ListBlackDate: [] };

describe("REQ-10960: cableado del calendario de la ficha con la pasarela de Tangol", () => {
  it("REQ-10960: a Tangol se le piden las tarifas en USD y en el idioma del catálogo (antes moneda «0» = ARS e idioma «1»)", async () => {
    const fetchImpl = vi.fn(async () => ({ ok: true, status: 200, json: async () => respuesta }) as unknown as Response);
    const deps = availabilityDeps(env, "2026-11-29", { fetch: fetchImpl as unknown as typeof fetch });
    expect(deps.rangeRates).not.toBeNull();
    const rango = await deps.rangeRates!(2490);
    expect(rango.currency).toBeNull();
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({ op: "getTourRates", payload: { tourId: 2490, languageCode: "0", currency: "USD" } });
  });

  it("REQ-10960: las variables TANGOL_CURRENCY_CODE y TANGOL_LANGUAGE_CODE siguen mandando cuando tienen valor", async () => {
    const fetchImpl = vi.fn(async () => ({ ok: true, status: 200, json: async () => respuesta }) as unknown as Response);
    const deps = availabilityDeps({ ...env, TANGOL_CURRENCY_CODE: "1", TANGOL_LANGUAGE_CODE: "1" }, "2026-11-29", { fetch: fetchImpl as unknown as typeof fetch });
    await deps.rangeRates!(2490);
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body)).payload).toEqual({ tourId: 2490, languageCode: "1", currency: "1" });
  });

  it("REQ-3468: con TANGOL_ENABLED apagado no hay forma de pedir tarifas y no se llama a nadie", () => {
    const fetchImpl = vi.fn();
    const deps = availabilityDeps({ TANGOL_ENABLED: "false" }, "2026-11-29", { fetch: fetchImpl as unknown as typeof fetch });
    expect(deps.rangeRates).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
