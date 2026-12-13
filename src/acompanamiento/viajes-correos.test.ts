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

describe("REQ-11416: aviso a Mila del recordatorio, el día del tour y la reseña, junto al correo", () => {
  const mila = () => vi.fn(async (_c: { estado: string; folio: string; hora?: string; puntoEncuentro?: string; confirmacion?: string }) => ({ enviado: false, motivo: "fuera_de_ventana" }));
  it("REQ-11416: el día anterior va «recordatorio» con hora y punto, y el correo sale igual; una sola vez por folio y estado", async () => {
    const avisarMila = mila();
    const t = deps("2026-12-18T21:00:00Z", [v({ ref: "SOL-20261213-AB12", phone: "+52 618 448 6729" })], { avisarMila });
    expect(await runTripEmails(t.d)).toMatchObject({ sent: 1, mila: 1 });
    expect(avisarMila).toHaveBeenCalledTimes(1);
    expect(avisarMila.mock.calls[0][0]).toMatchObject({ estado: "recordatorio", folio: "SOL-20261213-AB12", hora: "10:00", puntoEncuentro: "Florida 165" });
    expect(t.marks.has("SOL-20261213-AB12|mila_recordatorio")).toBe(true);
    expect(await runTripEmails(t.d)).toMatchObject({ sent: 0, mila: 0 });
    expect(avisarMila).toHaveBeenCalledTimes(1);
  });
  it("REQ-11416: la mañana del tour va «dia_tour» y al terminar «resena»", async () => {
    const a = mila();
    await runTripEmails(deps("2026-12-20T10:30:00Z", [v({ ref: "SOL-20261213-AB12", phone: "6184486729" })], { avisarMila: a }).d);
    expect(a.mock.calls.map((c) => c[0].estado)).toEqual(["dia_tour"]);
    const b = mila();
    await runTripEmails(deps("2026-12-20T17:10:00Z", [v({ ref: "SOL-20261213-AB12", phone: "6184486729" })], { avisarMila: b }).d);
    expect(b.mock.calls.map((c) => c[0].estado)).toEqual(["resena"]);
  });
  it("REQ-11416: sin teléfono, sin consentimiento o con la bandera del correo apagada no se avisa a Mila", async () => {
    const a = mila();
    await runTripEmails(deps("2026-12-18T21:00:00Z", [v({ ref: "SOL-20261213-AB12", phone: "" })], { avisarMila: a }).d);
    await runTripEmails(deps("2026-12-20T17:10:00Z", [v({ ref: "SOL-20261213-AB12", phone: "6184486729", consent: false })], { avisarMila: a }).d);
    await runTripEmails(deps("2026-12-18T21:00:00Z", [v({ ref: "SOL-20261213-AB12", phone: "6184486729" })], { avisarMila: a, remindersEnabled: false }).d);
    expect(a).not.toHaveBeenCalled();
  });
  it("REQ-11416: si el correo falla, Mila va igual; si Mila falla, el correo no cambia", async () => {
    const a = mila();
    const t = deps("2026-12-20T17:10:00Z", [v({ ref: "SOL-20261213-AB12", phone: "6184486729" })], { avisarMila: a });
    t.d.send = vi.fn(async () => { throw new Error("Resend 500"); });
    expect(await runTripEmails(t.d)).toMatchObject({ failed: 1, mila: 1 });
    const u = deps("2026-12-20T17:10:00Z", [v({ ref: "SOL-20261213-AB12", phone: "6184486729" })], { avisarMila: vi.fn(async () => { throw new Error("Mila 503"); }) });
    expect(await runTripEmails(u.d)).toMatchObject({ sent: 1 });
  });
  it("REQ-11416: sin avisarMila (interruptor apagado) todo queda como antes", async () => {
    const t = deps("2026-12-18T21:00:00Z", [v({ ref: "SOL-20261213-AB12", phone: "6184486729" })]);
    expect(await runTripEmails(t.d)).toMatchObject({ sent: 1, mila: 0 });
    expect([...t.marks].some((k) => k.includes("mila_"))).toBe(false);
  });
});
