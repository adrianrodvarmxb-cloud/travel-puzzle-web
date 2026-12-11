import { describe, it, expect, vi } from "vitest";
import { unsubscribe } from "./unsubscribe";

const TOKEN = "b".repeat(43);
const now = "2026-12-12T10:00:00.000Z";

describe("REQ-11203: baja en un clic", () => {
  it("REQ-11203: token existente = baja registrada con la fecha", async () => {
    const optOut = vi.fn(async () => true);
    expect(await unsubscribe(TOKEN, { repo: { optOut }, now })).toBe("ok");
    expect(optOut).toHaveBeenCalledWith(TOKEN, now);
  });
  it("REQ-11203: token mal formado o desconocido = unknown, sin tocar la base si está mal formado", async () => {
    const optOut = vi.fn(async () => false);
    expect(await unsubscribe("../x", { repo: { optOut }, now })).toBe("unknown");
    expect(optOut).not.toHaveBeenCalled();
    expect(await unsubscribe(TOKEN, { repo: { optOut }, now })).toBe("unknown");
  });
  it("REQ-11203: si la base falla no lanza", async () => {
    expect(await unsubscribe(TOKEN, { repo: { optOut: async () => { throw new Error("db"); } }, now })).toBe("failed");
  });
});
