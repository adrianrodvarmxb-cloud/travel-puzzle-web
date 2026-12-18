import { describe, it, expect, vi } from "vitest";
import { avisarSinSync, ALERTA_SYNC_KEY } from "./sync-alert";

const now = new Date("2026-12-18T12:00:00Z");
const alerta = { lastSuccessAt: "2026-12-17T08:00:00.000Z", hoursSinceLastSuccess: 28, alert: true };

function memKv() {
  const m = new Map<string, string>();
  return { m, get: async (k: string) => m.get(k) ?? null, put: vi.fn(async (k: string, v: string) => { m.set(k, v); }) };
}

describe("alerta de 26 h sin sync exitoso", () => {
  it("REQ-078: con más de 26 h sin sync exitoso avisa al PO una sola vez al día (el cron corre cada minuto)", async () => {
    const kv = memKv();
    const avisar = vi.fn(async (_a: { asunto: string; texto: string }) => undefined);
    expect(await avisarSinSync(alerta, { kv, avisar, now })).toBe(true);
    expect(await avisarSinSync(alerta, { kv, avisar, now })).toBe(false);
    expect(avisar).toHaveBeenCalledTimes(1);
    expect(avisar.mock.calls[0]![0].texto).toContain("28 h");
    expect(kv.put).toHaveBeenCalledWith(ALERTA_SYNC_KEY, now.toISOString(), { expirationTtl: 24 * 3600 });
  });

  it("REQ-078: sin alerta no avisa", async () => {
    const avisar = vi.fn(async (_a: { asunto: string; texto: string }) => undefined);
    expect(await avisarSinSync({ ...alerta, alert: false }, { kv: memKv(), avisar, now })).toBe(false);
    expect(avisar).not.toHaveBeenCalled();
  });

  it("REQ-078: sin KV no puede deduplicar y no avisa (evita un aviso por minuto); queda en el log", async () => {
    const avisar = vi.fn(async (_a: { asunto: string; texto: string }) => undefined);
    expect(await avisarSinSync(alerta, { kv: null, avisar, now })).toBe(false);
    expect(avisar).not.toHaveBeenCalled();
  });

  it("REQ-078: nunca hubo sync exitoso: avisa con ese texto", async () => {
    const avisar = vi.fn(async (_a: { asunto: string; texto: string }) => undefined);
    await avisarSinSync({ lastSuccessAt: null, hoursSinceLastSuccess: null, alert: true }, { kv: memKv(), avisar, now });
    expect(avisar.mock.calls[0]![0].texto).toContain("ninguna corrida exitosa");
  });
});
