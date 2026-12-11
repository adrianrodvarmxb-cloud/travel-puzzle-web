import { describe, it, expect, vi } from "vitest";
import { sendBookingConfirmation, sendStatusEmail, sendReviewRequest } from "./notify";

const record = {
  refNumber: "6782-1-244", tourExternalId: 6782, eventId: 1, adults: 2, children: 0, price: 0,
  email: "ana@example.com", firstName: "Ana", lastName: "P", phone: null,
  eventDate: "2026-10-31 08:00:00", eventUtcDate: "2026-10-31 06:00:00", language: "French",
  status: "active", manageToken: "tok", createdAt: new Date(), updatedAt: new Date(),
};
const tour = { title: "Free Tour Centro", provider: "Mpika", duration: "2:30", meetingPoint: { title: { es: "Zócalo" } } };
const more = [
  { title: "Free tour Coyoacán", url: "https://x/tours/a", imageUrl: "https://x/a.jpg", source: "freetour" as const },
  { title: "Traslado al aeropuerto", url: "https://x/traslados", imageUrl: "https://x/b.jpg", source: "affiliate" as const },
];
const TOKEN = "A".repeat(43);
const consent = { consentAt: "2026-12-11T00:00:00.000Z", optOutAt: null, token: TOKEN };
type Sent = { html: string; text: string; headers?: Record<string, string> };
const base = (send: (e: Sent) => Promise<string>, extra: object = {}) => ({
  enabled: true, lang: "es" as const, siteUrl: "https://x", getTour: async () => tour, getMoreTours: async () => more, send, freetourPostTourPromo: true, ...extra,
});

describe("REQ-11204: FREETOUR en «Más planes» solo después del tour y con consentimiento", () => {
  it("REQ-11204: con bandera y consentimiento vigente, el correo de después del tour sí los ofrece", async () => {
    const send = vi.fn(async (_e: Sent) => "id");
    await sendReviewRequest(record, base(send, { marketing: { get: async () => consent } }));
    expect(send.mock.calls[0][0].text).toContain("Free tour Coyoacán");
  });
  it("REQ-11204: con bandera pero sin consentimiento guardado (o sin repositorio), no", async () => {
    for (const marketing of [undefined, { get: async () => null }, { get: async () => ({ ...consent, consentAt: null }) }]) {
      const send = vi.fn(async (_e: Sent) => "id");
      await sendReviewRequest(record, base(send, { marketing }));
      expect(send.mock.calls[0][0].text).not.toContain("Free tour Coyoacán");
      expect(send.mock.calls[0][0].text).toContain("Traslado al aeropuerto");
    }
  });
  it("REQ-11204: tras darse de baja, o si está en «No publicidad», no", async () => {
    for (const marketing of [{ get: async () => ({ ...consent, optOutAt: "2026-12-12T00:00:00.000Z" }) }, { get: async () => consent, noPublicidad: async () => true }]) {
      const send = vi.fn(async (_e: Sent) => "id");
      await sendReviewRequest(record, base(send, { marketing }));
      expect(send.mock.calls[0][0].text).not.toContain("Free tour Coyoacán");
    }
  });
  it("REQ-11204: si leer la preferencia falla, no (y el correo sale igual)", async () => {
    const send = vi.fn(async (_e: Sent) => "id");
    expect(await sendReviewRequest(record, base(send, { marketing: { get: async () => { throw new Error("db"); } } }))).toBe("sent");
    expect(send.mock.calls[0][0].text).not.toContain("Free tour Coyoacán");
  });
  it("REQ-11204: confirmación, recordatorios y cambios de estado nunca los ofrecen, aun con consentimiento", async () => {
    for (const variant of [undefined, "reminder48", "dayOf"] as const) {
      const send = vi.fn(async (_e: Sent) => "id");
      await sendBookingConfirmation(record, base(send, { marketing: { get: async () => consent } }), { variant });
      expect(send.mock.calls[0][0].text).not.toContain("Free tour Coyoacán");
    }
    for (const kind of ["rejected", "canceled", "modified"] as const) {
      const send = vi.fn(async (_e: Sent) => "id");
      await sendStatusEmail(kind, record, base(send, { marketing: { get: async () => consent } }));
      expect(send.mock.calls[0][0].text).not.toContain("Free tour Coyoacán");
    }
  });
});

describe("REQ-11203: baja en un clic en el correo de después del tour", () => {
  it("REQ-11203: con consentimiento, el correo lleva el enlace de baja y las cabeceras RFC 8058", async () => {
    const send = vi.fn(async (_e: Sent) => "id");
    await sendReviewRequest(record, base(send, { marketing: { get: async () => consent } }));
    const e = send.mock.calls[0][0];
    expect(e.html).toContain(`https://x/baja/${TOKEN}`);
    expect(e.text).toContain(`https://x/baja/${TOKEN}`);
    expect(e.headers).toEqual({ "List-Unsubscribe": `<https://x/api/baja/${TOKEN}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" });
  });
  it("REQ-11203: sin consentimiento (o ya dado de baja) no hay enlace ni cabeceras", async () => {
    for (const marketing of [undefined, { get: async () => null }, { get: async () => ({ ...consent, optOutAt: "2026-12-12T00:00:00.000Z" }) }]) {
      const send = vi.fn(async (_e: Sent) => "id");
      await sendReviewRequest(record, base(send, { marketing }));
      expect(send.mock.calls[0][0].html).not.toContain("/baja/");
      expect(send.mock.calls[0][0].headers).toBeUndefined();
    }
  });
});
