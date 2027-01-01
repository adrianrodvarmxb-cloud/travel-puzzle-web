import { describe, expect, it } from "vitest";
import { buscarCruce } from "./cruce";
import { seCruzan, CRUCE_COPY } from "./lib/cruce";
import { RESERVA_LANGS } from "./lib/reserva-extras";
import { sendBookingConfirmation } from "./notify";

const a = { eventUtcDate: "2026-12-24 10:00:00", duration: "2:00" };
const record = { refNumber: "1", email: "ana@example.com", status: "active", tourExternalId: 1, eventUtcDate: a.eventUtcDate };

describe("REQ-12447: aviso de dos tours a la misma hora", () => {
  it("REQ-12447: se cruzan si los horarios se enciman; pegados uno tras otro no", () => {
    expect(seCruzan(a, { eventUtcDate: "2026-12-24 11:59:00", duration: "2:00" })).toBe(true);
    expect(seCruzan(a, { eventUtcDate: "2026-12-24 12:00:00", duration: "2:00" })).toBe(false);
    expect(seCruzan(a, { eventUtcDate: "2026-12-24 08:00:00", duration: "2:00" })).toBe(false);
    expect(seCruzan(a, { eventUtcDate: null, duration: "2:00" })).toBe(false);
  });
  it("REQ-12447: encuentra la otra reserva activa y se salta la propia", async () => {
    const otra = { ...record, refNumber: "2", tourExternalId: 2, eventUtcDate: "2026-12-24 11:00:00" };
    const d = { otras: async () => [record, otra], duracion: async () => "2:00" };
    expect(await buscarCruce(record, d)).toBe("2");
    expect(await buscarCruce(record, { ...d, otras: async () => [record] })).toBeNull();
    expect(await buscarCruce({ ...record, status: "canceled" }, d)).toBeNull();
  });
  it("REQ-12447: la confirmación lo dice solo si hay cruce, en los 6 idiomas", async () => {
    const full = { ...record, eventId: 1, adults: 1, children: 0, price: 0, firstName: "Ana", lastName: "R", phone: null, eventDate: a.eventUtcDate, language: null, manageToken: "tok", createdAt: new Date(), updatedAt: new Date() };
    const enviar = async (cruce: string | null) => {
      let out = "";
      await sendBookingConfirmation(full, { enabled: true, lang: "es", siteUrl: "https://x.test", getTour: async () => null, hayCruce: async () => cruce, send: async (e: { text: string }) => { out = e.text; } } as never);
      return out;
    };
    expect(await enviar("2")).toContain(`${CRUCE_COPY.es} (2)`);
    expect(await enviar(null)).not.toContain(CRUCE_COPY.es);
    for (const l of RESERVA_LANGS) expect(CRUCE_COPY[l]).toBeTruthy();
  });
});
