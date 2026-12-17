import { describe, it, expect } from "vitest";
import { reservaCopy, describeIn, headlineIn, cancelNoticeIn } from "./reserva-copy";
import { RESERVA_LANGS } from "./reserva-extras";
import { bookingHeadline } from "./booking-status";
import { cancelNotice } from "./cancel-policy";
import { describeBooking } from "@/notifications/lib/booking-email";

const b = { eventDate: "2026-12-28 10:00:00", adults: 2, children: 1, tourLanguage: "Spanish" };

describe("Mi reserva en el idioma del sitio", () => {
  it("REQ-10604: en español sale idéntico a lo publicado (titular, fecha, personas e idioma)", () => {
    for (const s of ["active", "canceled", "cancel_requested", "unpaid", "rejected"]) {
      const h = headlineIn("es", s, s === "unpaid" ? "/pago" : null);
      const old = bookingHeadline(s, s === "unpaid" ? "/pago" : null);
      expect([h.label, h.title, h.active]).toEqual([old.label, old.title, old.active]);
    }
    expect(describeIn("es", b)).toEqual(describeBooking("es", b));
  });

  it("REQ-10604: fechas sin Intl en los 6 idiomas", () => {
    expect(describeIn("en", b).when).toBe("December 28, 2026, 10:00");
    expect(describeIn("fr", b).when).toBe("28 décembre 2026, 10:00");
    expect(describeIn("de", b).when).toBe("28. Dezember 2026, 10:00");
    expect(describeIn("pt", b)).toEqual({ when: "28 de dezembro de 2026, 10:00", people: "2 adultos, 1 criança", tourLang: "Espanhol" });
    expect(describeIn("it", { ...b, adults: 1, children: 0 }).people).toBe("1 adulto");
  });

  it("REQ-10604: solo «active» promete el lugar en cualquier idioma (REQ-065)", () => {
    for (const l of RESERVA_LANGS) {
      expect(headlineIn(l, "active", null).active).toBe(true);
      expect(headlineIn(l, "algo-raro", null).active).toBe(false);
      expect(headlineIn(l, "canceled", null).title).not.toBe(headlineIn(l, "active", null).title);
    }
  });

  it("REQ-10604: la regla de cancelación se traduce sin cambiar su sentido (REQ-934)", () => {
    const now = new Date("2026-12-20T00:00:00Z");
    const paid = cancelNotice({ paid: true, eventUtcDate: "2026-12-28 16:00:00" }, now);
    expect(cancelNoticeIn("es", paid)).toEqual(paid);
    expect(cancelNoticeIn("en", paid).confirm).toMatch(/automatic/);
    const late = cancelNotice({ paid: true, eventUtcDate: "2026-12-20 10:00:00" }, now);
    expect(cancelNoticeIn("de", late).confirm).toMatch(/keine Erstattung/);
    expect(cancelNoticeIn("fr", cancelNotice({ paid: false, eventUtcDate: null }, now)).summary).toMatch(/gratuit/);
  });

  it("REQ-10604: ningún texto vacío en ningún idioma", () => {
    const walk = (o: unknown): void => {
      if (typeof o === "string") expect(o.trim().length).toBeGreaterThan(0);
      else if (o && typeof o === "object") Object.values(o).forEach(walk);
    };
    for (const l of RESERVA_LANGS) walk(reservaCopy(l));
  });
});
