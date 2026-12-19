import { describe, it, expect, vi } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { sendBookingConfirmation, sendStatusEmail, sendReviewRequest } from "./notify";

// REQ-11540: FREETOUR guarda el idioma en que se compró y sus correos salen en ese idioma (como Viator, GYG y Civitatis).
const record = {
  refNumber: "6782-1-244", tourExternalId: 6782, eventId: 1, adults: 2, children: 1, price: 0,
  email: "ana@example.com", firstName: "Ana", lastName: "P", phone: null,
  eventDate: "2027-01-15 10:00:00", eventUtcDate: "2027-01-15 09:00:00", language: "Spanish",
  status: "active", manageToken: "tok", createdAt: new Date(), updatedAt: new Date(),
};
const tour = { title: "Free Tour Centro", provider: "Mpika", duration: "2:30", meetingPoint: { title: { es: "Zócalo" } } };
const base = (send: ReturnType<typeof vi.fn>) => ({ enabled: true, lang: "es" as const, siteUrl: "https://travelpuzzle.com.mx", getTour: async () => tour, send });

describe("REQ-11540: correos de FREETOUR en el idioma de la compra", () => {
  it("REQ-11540: la confirmación sale en portugués aunque el llamador diga español", async () => {
    const send = vi.fn().mockResolvedValue(undefined);
    expect(await sendBookingConfirmation({ ...record, purchaseLanguage: "pt" }, base(send))).toBe("sent");
    const m = send.mock.calls[0][0];
    expect(m.subject).toBe("Sua reserva está confirmada – Free Tour Centro");
    expect(m.text).toContain("2 adultos, 1 criança");
    expect(m.html).toContain("Espanhol");
  });
  it("REQ-11540: cancelación en francés, reseña en alemán y modificación en italiano", async () => {
    const send = vi.fn().mockResolvedValue(undefined);
    await sendStatusEmail("canceled", { ...record, purchaseLanguage: "fr" }, base(send));
    expect(send.mock.calls[0][0].subject).toBe("Votre réservation a été annulée – Free Tour Centro");
    await sendReviewRequest({ ...record, purchaseLanguage: "de" }, base(send));
    expect(send.mock.calls[1][0].subject).toBe("Wie war deine Tour? – Free Tour Centro");
    await sendStatusEmail("modified", { ...record, purchaseLanguage: "it" }, base(send));
    expect(send.mock.calls[2][0].subject).toBe("La tua prenotazione è stata aggiornata – Free Tour Centro");
  });
  it("REQ-11540: sin idioma guardado (reservas de antes) se queda el del llamador", async () => {
    const send = vi.fn().mockResolvedValue(undefined);
    await sendBookingConfirmation({ ...record, purchaseLanguage: null }, base(send));
    expect(send.mock.calls[0][0].subject).toBe("Tu reserva está confirmada – Free Tour Centro");
  });
  it("REQ-11540: la migración 0052 solo agrega la columna y conserva los datos", () => {
    const SQL = readFileSync("migrations/0052_freetour_idioma_compra.sql", "utf8");
    expect(SQL.replace(/--[^\n]*/g, "")).not.toMatch(/\b(DROP|UPDATE|DELETE|INSERT|RENAME)\b/i);
    type Db = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => unknown[] } };
    const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };
    const d = new DatabaseSync(":memory:");
    d.exec(readFileSync("migrations/0002_freetour_bookings.sql", "utf8"));
    d.exec(`INSERT INTO "FreetourBooking" ("refNumber","eventId","adults","children","price","email","firstName","lastName","status","manageToken","updatedAt") VALUES ('R1',1,2,0,0,'a@b.c','A','B','active','tok',CURRENT_TIMESTAMP)`);
    d.exec(SQL);
    expect(d.prepare(`SELECT "refNumber","purchaseLanguage" FROM "FreetourBooking"`).all()).toEqual([{ refNumber: "R1", purchaseLanguage: null }]);
  });
});

describe("REQ-11540: «Modificar reserva» en los 6 idiomas", () => {
  it("REQ-11540: cada idioma trae todos los textos y el español queda igual que antes", async () => {
    const { modificarCopy } = await import("./lib/modificar-copy");
    const es = modificarCopy("es");
    for (const l of ["es", "en", "pt", "fr", "de", "it"] as const) {
      const t = modificarCopy(l);
      for (const [k, v] of Object.entries(t)) if (typeof v === "string") expect(v.trim(), `${l}.${k}`).not.toBe("");
      expect(Object.keys(t.messages).sort()).toEqual(Object.keys(es.messages).sort());
      if (l !== "es") expect(t.title).not.toBe(es.title);
    }
    expect(es.messages.no_availability).toBe("Ya no hay lugares suficientes en ese horario. Elige otro.");
    expect(es.save).toBe("Guardar cambio  →");
  });

  it("REQ-11540: el día del horario sale en el idioma, sin Intl", async () => {
    const { modificarCopy, dayLabelIn } = await import("./lib/modificar-copy");
    expect(dayLabelIn(modificarCopy("es"), "2026-11-12 16:00")).toBe("jueves, 12 de noviembre");
    expect(dayLabelIn(modificarCopy("en"), "2026-11-12")).toBe("Thursday, November 12");
    expect(dayLabelIn(modificarCopy("de"), "2026-11-12")).toBe("Donnerstag, 12. November");
    expect(dayLabelIn(modificarCopy("pt"), "2026-11-12")).toBe("quinta-feira, 12 de novembro");
  });
});
