import { describe, it, expect, vi } from "vitest";
import { runAutoEmails, type AutoEmailDeps } from "./auto-emails";
import { buildStatusEmail } from "@/notifications/lib/status-emails";

const record = {
  refNumber: "6782-20261030162746-244", tourExternalId: 6782, eventId: 1, adults: 2, children: 0, price: 0,
  email: "ana@example.com", firstName: "Ana", lastName: "P", phone: null,
  eventDate: "2026-11-02 10:00:00", eventUtcDate: "2026-11-02 16:00:00", language: "Spanish",
  status: "active", manageToken: "tok", createdAt: new Date(), updatedAt: new Date(),
};
const deps = (over: Partial<AutoEmailDeps> = {}): AutoEmailDeps => ({
  now: new Date("2026-11-02T13:00:00Z"), reviewsEnabled: true, listCandidates: vi.fn(async () => [record]), sentKinds: vi.fn(async () => new Set<string>()),
  markSent: vi.fn(async () => {}), freetourStatus: vi.fn(async () => "canceled"), setStatus: vi.fn(async () => true), getDuration: vi.fn(async () => "2:00"),
  send: vi.fn(async () => "sent" as const), ...over,
});

describe("REQ-11361: si FREETOUR cancela, el cliente recibe el aviso (antes: cambio de estado en silencio)", () => {
  it("REQ-11361: cambia el estado y avisa al cliente una vez con el estado nuevo", async () => {
    const notifyClosed = vi.fn(async () => undefined);
    const d = deps({ notifyClosed });
    expect(await runAutoEmails(d)).toMatchObject({ closed: 1, sent: 0 });
    expect(notifyClosed).toHaveBeenCalledWith(expect.objectContaining({ refNumber: record.refNumber, status: "canceled" }), "canceled");
  });
  it("REQ-11361: si el estado ya era ese (el webhook ya avisó), no se duplica", async () => {
    const notifyClosed = vi.fn(async () => undefined);
    await runAutoEmails(deps({ notifyClosed, setStatus: vi.fn(async () => false) }));
    expect(notifyClosed).not.toHaveBeenCalled();
  });
  it("REQ-11361: el correo dice «el organizador canceló», con reembolso automático si era de pago, y sin promover FREETOUR", () => {
    const base = { kind: "canceled" as const, lang: "es" as const, refNumber: "R1", firstName: "Ana", tourTitle: "Free tour Centro", eventDate: "2026-11-02 10:00:00", tourLanguage: "Spanish", adults: 2, children: 0, logoUrl: "https://tp.test/l.png", byOrganizer: true };
    const m = buildStatusEmail(base);
    expect(m.subject).toBe("El organizador canceló tu tour – Free tour Centro");
    expect(m.text).toContain("el organizador canceló este tour");
    expect(m.text).not.toContain("Gracias por avisar a tiempo");
    expect(buildStatusEmail({ ...base, paid: true }).text).toContain("el reembolso de lo que pagaste es automático");
    expect(buildStatusEmail({ ...base, byOrganizer: false }).subject).toBe("Tu reserva quedó cancelada – Free tour Centro");
  });
});
