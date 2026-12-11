import { describe, expect, it, vi } from "vitest";
import { recordBookingConsent } from "./booking-consent";

const now = new Date("2026-12-11T10:00:00.000Z");
describe("REQ-11202: consentimiento al reservar", () => {
  it("REQ-11202: con la casilla marcada y la bandera encendida se guarda con versión, método y fecha", async () => {
    const repo = { recordConsent: vi.fn(async () => {}) };
    expect(await recordBookingConsent(true, "ana@mail.com", { enabled: true, repo, now })).toBe("saved");
    expect(repo.recordConsent).toHaveBeenCalledWith("ana@mail.com", { version: "2026-12-11", method: "casilla-reserva", now: "2026-12-11T10:00:00.000Z" });
  });
  it("REQ-11202: sin casilla, con la bandera apagada o con otro valor no se guarda nada", async () => {
    const repo = { recordConsent: vi.fn(async () => {}) };
    expect(await recordBookingConsent(undefined, "a@b.c", { enabled: true, repo, now })).toBe("skipped");
    expect(await recordBookingConsent(true, "a@b.c", { enabled: false, repo, now })).toBe("skipped");
    expect(await recordBookingConsent("true", "a@b.c", { enabled: true, repo, now })).toBe("skipped");
    expect(repo.recordConsent).not.toHaveBeenCalled();
  });
  it("REQ-11202: si la base falla, la reserva sigue (no lanza)", async () => {
    const repo = { recordConsent: vi.fn(async () => { throw new Error("no such table"); }) };
    expect(await recordBookingConsent(true, "a@b.c", { enabled: true, repo, now })).toBe("failed");
  });
});
