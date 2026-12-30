import { describe, expect, it } from "vitest";
import { sendBookingConfirmation } from "@/booking/notify";

const record = { refNumber: "6782-1-1", tourExternalId: null, eventId: 1, adults: 1, children: 0, price: 0, email: "ana@example.com", firstName: "Ana", lastName: "R", phone: null,
  eventDate: "2026-12-24 10:00:00", eventUtcDate: "2026-12-24 10:00:00", language: null, status: "active", manageToken: "tok", createdAt: new Date(), updatedAt: new Date() };

async function enviar(variant?: "reminder48" | "dayOf") {
  let out: { text: string; html: string } | undefined;
  await sendBookingConfirmation(record, { enabled: true, lang: "es", siteUrl: "https://x.test", getTour: async () => null, send: async (e: never) => { out = e; } } as never, variant ? { variant } : {});
  return out!;
}

describe("REQ-12447: los recordatorios preguntan si va", () => {
  it("REQ-12447: el recordatorio lleva el enlace; la confirmación no", async () => {
    for (const v of ["reminder48", "dayOf"] as const) {
      const r = await enviar(v);
      expect(r.html).toContain("https://x.test/reserva/tok#voy");
      expect(r.text).toContain("¿Vas a ir a tu tour? https://x.test/reserva/tok#voy");
    }
    expect((await enviar()).html).not.toContain("#voy");
  });
});
