import { describe, expect, it } from "vitest";
import { sendBookingConfirmation } from "./notify";

const record = (refNumber: string) => ({ refNumber, tourExternalId: null, eventId: 1, adults: 1, children: 0, price: 0, email: "ana@example.com", firstName: "Ana", lastName: "R", phone: null,
  eventDate: "2026-12-24 10:00:00", eventUtcDate: "2026-12-24 10:00:00", language: null, status: "active", manageToken: "t", createdAt: new Date(), updatedAt: new Date() });

async function enviar(ref: string) {
  let out: { replyTo?: string; text: string } | undefined;
  await sendBookingConfirmation(record(ref), { enabled: true, lang: "es", siteUrl: "https://x.test", getTour: async () => null, send: async (e: never) => { out = e; } } as never, { variant: "reminder48" });
  return out!;
}

describe("REQ-12278: el recordatorio dice cómo avisar al guía", () => {
  it("REQ-12448: toda reserva de FREETOUR lleva la respuesta a comercial@", async () => {
    const prueba = await enviar("6782-20261223000000-1");
    expect(prueba.replyTo).toBe("comercial@travelpuzzle.com.mx");
    const real = await enviar("14346-20261223000000-1");
    expect(real.replyTo).toBe("comercial@travelpuzzle.com.mx");
    expect((await enviar("TP-AB12")).replyTo).toBeUndefined();
  });
});
