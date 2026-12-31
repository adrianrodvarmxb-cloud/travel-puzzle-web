import { describe, expect, it } from "vitest";
import { sendReviewRequest } from "@/booking/notify";

const record = { refNumber: "6782-1-1", tourExternalId: null, eventId: 1, adults: 1, children: 0, price: 0, email: "ana@example.com", firstName: "Ana", lastName: "R", phone: null,
  eventDate: "2026-12-24 10:00:00", eventUtcDate: "2026-12-24 10:00:00", language: null, status: "active", manageToken: "tok", createdAt: new Date(), updatedAt: new Date() };

describe("REQ-12446: el correo de después del tour pregunta si fue", () => {
  it("REQ-12446: lleva el enlace a la pregunta en la reserva", async () => {
    let out: { text: string; html: string } | undefined;
    await sendReviewRequest(record, { enabled: true, lang: "es", siteUrl: "https://x.test", getTour: async () => null, send: async (e: never) => { out = e; } } as never);
    expect(out!.html).toContain("https://x.test/reserva/tok#asistencia");
    expect(out!.text).toContain("¿Fuiste a tu tour? https://x.test/reserva/tok#asistencia");
  });
});
