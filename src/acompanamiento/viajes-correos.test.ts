import { describe, it, expect, vi } from "vitest";
import { runTripEmails, type TripEmailDeps, type ViajeCandidato } from "./viajes-correos";

const v = (o: Partial<ViajeCandidato> = {}): ViajeCandidato => ({
  id: "req_1", ref: "SOL-1", tripId: "tour_1", tripTitle: "City tour", optionName: "Regular", date: "2026-12-20", endDate: null, time: "10:00", hotel: "",
  firstName: "Ana", lastName: "Prueba", email: "ana@example.com", language: "es", consent: true,
  reserva: { provider: "tangol", status: "CONFIRMED", supplierReference: "OX2528" }, ...o,
});
const ctx = { zona: "America/Argentina/Buenos_Aires", detalle: { puntoEncuentro: "Florida 165", mapsUrl: "https://www.google.com/maps/search/?api=1&query=Florida+165", duracionMin: 180, duracion: "3 h", idiomas: "Español", queLlevar: ["Agua"], horasCancelacion: 48, ciudad: "Buenos Aires", pais: "AR", proveedor: "tangol", recogida: false } };

function deps(now: string, cands: ViajeCandidato[], o: Partial<TripEmailDeps> = {}) {
  const marks = new Set<string>();
  const send = vi.fn(async (_m: { to: string; subject: string; html: string; text: string }) => undefined);
  const d: TripEmailDeps = {
    now: new Date(now), remindersEnabled: true, reviewsEnabled: true, logoUrl: "https://tp.test/l.png", whatsapp: "+52 55 1111 2222",
    listCandidates: vi.fn(async () => cands), contexto: vi.fn(async () => ctx),
    sentKinds: vi.fn(async () => new Set(marks)), markSent: vi.fn(async (r: string, k: string) => void marks.add(`${r}|${k}`)), send, ...o,
  };
  return { d, send, marks };
}

describe("REQ-11356: recordatorio de reservas de Tangol y Big Bus confirmadas (cron de booking-emails)", () => {
  it("REQ-11356: 40 h antes manda el recordatorio con punto de encuentro y lo marca una sola vez", async () => {
    const t = deps("2026-12-18T21:00:00Z", [v()]);
    expect(await runTripEmails(t.d)).toMatchObject({ sent: 1 });
    expect(t.send.mock.calls[0][0].subject).toContain("Tu tour es en 2 días");
    expect(t.send.mock.calls[0][0].text).toContain("Florida 165");
    expect(t.marks.has("SOL-1|viaje_reminder48")).toBe(true);
    expect(await runTripEmails(t.d)).toMatchObject({ sent: 0 });
  });
  it("REQ-11356: sin OctoBooking CONFIRMED (bajo solicitud o falló) no hay recordatorio; con la bandera apagada tampoco", async () => {
    const a = deps("2026-12-18T21:00:00Z", [v({ reserva: { provider: "tangol", status: "PENDING_REVIEW", supplierReference: null } }), v({ ref: "SOL-2", reserva: null })]);
    expect(await runTripEmails(a.d)).toMatchObject({ sent: 0 });
    const b = deps("2026-12-18T21:00:00Z", [v()], { remindersEnabled: false });
    expect(await runTripEmails(b.d)).toMatchObject({ sent: 0, skipped: 1 });
  });
});

describe("REQ-11359: reseña post-tour con la bandera y el consentimiento de FREETOUR", () => {
  it("REQ-11359: tras el tour sale la reseña (también bajo solicitud sin reserva API)", async () => {
    const t = deps("2026-12-20T17:10:00Z", [v({ reserva: null })]);
    expect(await runTripEmails(t.d)).toMatchObject({ sent: 1 });
    expect(t.send.mock.calls[0][0].subject).toContain("¿Qué tal estuvo?");
    expect(t.marks.has("SOL-1|viaje_review")).toBe(true);
  });
  it("REQ-11359: con REVIEW_EMAILS_ENABLED apagada o sin consentimiento no sale", async () => {
    expect(await runTripEmails(deps("2026-12-20T17:10:00Z", [v()], { reviewsEnabled: false }).d)).toMatchObject({ sent: 0, skipped: 1 });
    expect(await runTripEmails(deps("2026-12-20T17:10:00Z", [v({ consent: false })]).d)).toMatchObject({ sent: 0, skipped: 1 });
  });
  it("REQ-11359: un envío que falla no se marca y se reintenta en la siguiente vuelta", async () => {
    const t = deps("2026-12-20T17:10:00Z", [v()], {});
    t.d.send = vi.fn(async () => { throw new Error("Resend 500"); });
    expect(await runTripEmails(t.d)).toMatchObject({ failed: 1, sent: 0 });
    expect(t.marks.size).toBe(0);
  });
  it("REQ-11405: con enlaces de reseña, las estrellas del correo abren la página de reseña del viaje; si fallan, WhatsApp", async () => {
    const urls = [1, 2, 3, 4, 5].map((n) => `https://tp.test/resenas/viaje?ref=SOL-1&rate=${n}`);
    const t = deps("2026-12-20T17:10:00Z", [v({ reserva: null })], { reviewUrls: vi.fn(async () => urls) });
    expect(await runTripEmails(t.d)).toMatchObject({ sent: 1 });
    expect(t.send.mock.calls[0][0].text).toContain(urls[4]);
    const f = deps("2026-12-20T17:10:00Z", [v({ reserva: null })], { reviewUrls: vi.fn(async () => { throw new Error("sin secreto"); }) });
    expect(await runTripEmails(f.d)).toMatchObject({ sent: 1 });
    expect(f.send.mock.calls[0][0].text).toContain("wa.me/525511112222");
  });
});

describe("REQ-11418: INC-036 · reserva cancelada con el operador fuera del sitio → no sale el recordatorio", () => {
  // Reproduce SOL-20261212-106D: OctoBooking CONFIRMED y TripRequest paid, pero Tangol ya la canceló (OX2528).
  const inc = (o: Partial<TripEmailDeps> = {}) => deps("2026-12-13T18:30:00Z", [v({ ref: "SOL-20261212-106D", date: "2026-12-15", time: "15:30", reserva: { provider: "tangol", status: "CONFIRMED", supplierReference: "OX2528", uuid: "ob-1" } })], {
    estadoOperador: vi.fn(async () => "canceled" as const), marcarCancelada: vi.fn(async () => true), avisarPO: vi.fn(async () => undefined), adminUrl: "https://tp.test/admin/solicitudes", ...o,
  });
  it("REQ-11418: Tangol dice cancelada → no manda, deja OctoBooking CANCELLED y avisa al PO una sola vez", async () => {
    const t = inc();
    expect(await runTripEmails(t.d)).toMatchObject({ sent: 0, frenados: 1 });
    expect(t.send).not.toHaveBeenCalled();
    expect(t.d.estadoOperador).toHaveBeenCalledWith(expect.objectContaining({ reserva: expect.objectContaining({ supplierReference: "OX2528" }) }));
    expect(t.d.marcarCancelada).toHaveBeenCalledTimes(1);
    expect(t.d.avisarPO).toHaveBeenCalledWith(expect.objectContaining({ subject: expect.stringContaining("SOL-20261212-106D") }));
    expect(t.marks.has("SOL-20261212-106D|viaje_vigilancia_cancelada")).toBe(true);
    expect(await runTripEmails(t.d)).toMatchObject({ sent: 0 });
    expect(t.d.avisarPO).toHaveBeenCalledTimes(1);
  });
  it("REQ-11418: Tangol confirma → sale el recordatorio; la consulta falla o no se entiende → sale igual y se registra", async () => {
    const ok = inc({ estadoOperador: vi.fn(async () => "confirmed" as const) });
    expect(await runTripEmails(ok.d)).toMatchObject({ sent: 1, frenados: 0, sinVerificar: 0 });
    const falla = inc({ estadoOperador: vi.fn(async () => { throw new Error("pasarela 502"); }) });
    expect(await runTripEmails(falla.d)).toMatchObject({ sent: 1, sinVerificar: 1 });
    expect(falla.d.marcarCancelada).not.toHaveBeenCalled();
    const raro = inc({ estadoOperador: vi.fn(async () => "unknown" as const) });
    expect(await runTripEmails(raro.d)).toMatchObject({ sent: 1, sinVerificar: 1 });
  });
  it("REQ-11418: la reseña post-tour no consulta al operador (el tour ya pasó)", async () => {
    const t = deps("2026-12-20T17:10:00Z", [v()], { estadoOperador: vi.fn(async () => "canceled" as const) });
    await runTripEmails(t.d);
    expect(t.d.estadoOperador).not.toHaveBeenCalled();
  });
});

describe("REQ-11419: solicitudes o reservas canceladas no reciben recordatorio ni reseña", () => {
  it("REQ-11419: TripRequest cancelada o reembolsada → nada; OctoBooking CANCELLED → tampoco reseña", async () => {
    const a = deps("2026-12-18T21:00:00Z", [v({ status: "cancel_refund_pending" }), v({ ref: "SOL-2", status: "refunded" })]);
    expect(await runTripEmails(a.d)).toMatchObject({ sent: 0 });
    const b = deps("2026-12-20T17:10:00Z", [v({ reserva: { provider: "tangol", status: "CANCELLED", supplierReference: "OX2528" } })]);
    expect(await runTripEmails(b.d)).toMatchObject({ sent: 0 });
    const c = deps("2026-12-20T17:10:00Z", [v({ status: "paid" })]);
    expect(await runTripEmails(c.d)).toMatchObject({ sent: 1 });
  });
});
