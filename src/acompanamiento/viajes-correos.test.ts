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
    const t = deps("2026-12-18T21:00:00Z", [v({ ref: "SOL-20261213-AB12", phone: "+52 555 000 0001" })], { avisarMila });
    expect(await runTripEmails(t.d)).toMatchObject({ sent: 1, mila: 1 });
    expect(avisarMila).toHaveBeenCalledTimes(1);
    expect(avisarMila.mock.calls[0][0]).toMatchObject({ estado: "recordatorio", folio: "SOL-20261213-AB12", hora: "10:00", puntoEncuentro: "Florida 165" });
    expect(t.marks.has("SOL-20261213-AB12|mila_recordatorio")).toBe(true);
    expect(await runTripEmails(t.d)).toMatchObject({ sent: 0, mila: 0 });
    expect(avisarMila).toHaveBeenCalledTimes(1);
  });
  it("REQ-11416: la mañana del tour va «dia_tour» y al terminar «resena»", async () => {
    const a = mila();
    await runTripEmails(deps("2026-12-20T10:30:00Z", [v({ ref: "SOL-20261213-AB12", phone: "5550000001" })], { avisarMila: a }).d);
    expect(a.mock.calls.map((c) => c[0].estado)).toEqual(["dia_tour"]);
    const b = mila();
    await runTripEmails(deps("2026-12-20T17:10:00Z", [v({ ref: "SOL-20261213-AB12", phone: "5550000001" })], { avisarMila: b }).d);
    expect(b.mock.calls.map((c) => c[0].estado)).toEqual(["resena"]);
  });
  it("REQ-11416: sin teléfono, sin consentimiento o con la bandera del correo apagada no se avisa a Mila", async () => {
    const a = mila();
    await runTripEmails(deps("2026-12-18T21:00:00Z", [v({ ref: "SOL-20261213-AB12", phone: "" })], { avisarMila: a }).d);
    await runTripEmails(deps("2026-12-20T17:10:00Z", [v({ ref: "SOL-20261213-AB12", phone: "5550000001", consent: false })], { avisarMila: a }).d);
    await runTripEmails(deps("2026-12-18T21:00:00Z", [v({ ref: "SOL-20261213-AB12", phone: "5550000001" })], { avisarMila: a, remindersEnabled: false }).d);
    expect(a).not.toHaveBeenCalled();
  });
  it("REQ-11416: si el correo falla, Mila va igual; si Mila falla, el correo no cambia", async () => {
    const a = mila();
    const t = deps("2026-12-20T17:10:00Z", [v({ ref: "SOL-20261213-AB12", phone: "5550000001" })], { avisarMila: a });
    t.d.send = vi.fn(async () => { throw new Error("Resend 500"); });
    expect(await runTripEmails(t.d)).toMatchObject({ failed: 1, mila: 1 });
    const u = deps("2026-12-20T17:10:00Z", [v({ ref: "SOL-20261213-AB12", phone: "5550000001" })], { avisarMila: vi.fn(async () => { throw new Error("Mila 503"); }) });
    expect(await runTripEmails(u.d)).toMatchObject({ sent: 1 });
  });
  it("REQ-11416: sin avisarMila (interruptor apagado) todo queda como antes", async () => {
    const t = deps("2026-12-18T21:00:00Z", [v({ ref: "SOL-20261213-AB12", phone: "5550000001" })]);
    expect(await runTripEmails(t.d)).toMatchObject({ sent: 1, mila: 0 });
    expect([...t.marks].some((k) => k.includes("mila_"))).toBe(false);
  });
});

describe("REQ-11416: el aviso a Mila pasa por el candado del operador (INC-036)", () => {
  it("REQ-11416: correo ya enviado, Mila pendiente y el operador la canceló → Mila no recibe el recordatorio", async () => {
    const avisarMila = vi.fn(async () => ({}));
    const t = deps("2026-12-18T21:00:00Z", [v({ ref: "SOL-20261213-AB12", phone: "5550000001", reserva: { provider: "tangol", status: "CONFIRMED", supplierReference: "OX2528", uuid: "ob-1" } })], {
      avisarMila, estadoOperador: vi.fn(async () => "canceled" as const), marcarCancelada: vi.fn(async () => true), avisarPO: vi.fn(async () => undefined),
    });
    t.marks.add("SOL-20261213-AB12|viaje_reminder48");
    expect(await runTripEmails(t.d)).toMatchObject({ sent: 0, frenados: 1, mila: 0 });
    expect(avisarMila).not.toHaveBeenCalled();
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

describe("REQ-11789: viajes bajo solicitud confirmados y pagados reciben el correo de la mañana del viaje", () => {
  const sol = { proveedorId: "fantastica-china", proveedor: "Fantástica China", confirmacion: "FC-123", zona: "Asia/Shanghai" };
  // Varios días y sin hora: 7:00 de Shanghái = 23:00 UTC del día anterior.
  const viaje = (o: Partial<ViajeCandidato> = {}) => v({ status: "paid", reserva: null, solicitud: sol, time: "", endDate: "2026-12-27", ...o });
  const sinZona = { zona: null, detalle: { ...ctx.detalle, horasCancelacion: 48 } };

  it("REQ-11789: sale el día que empieza, con punto, confirmación y teléfono, sin «todo el día» ni plazo de cancelación; una sola vez", async () => {
    const t = deps("2026-12-19T23:05:00Z", [viaje()], { contexto: vi.fn(async () => sinZona) });
    expect(await runTripEmails(t.d)).toMatchObject({ sent: 1 });
    const { text } = t.send.mock.calls[0][0];
    expect(t.marks.has("SOL-1|viaje_dayOf")).toBe(true);
    expect(text).toContain("Florida 165");
    expect(text).toContain("FC-123");
    expect(text).toContain("hoy empieza tu viaje");
    expect(text).not.toContain("Válido todo el día");
    expect(text).not.toContain("48 horas");
    expect(await runTripEmails(t.d)).toMatchObject({ sent: 0 });
  });

  it("REQ-11872: el teléfono que el operador dio al confirmar sale en el correo de la mañana del viaje", async () => {
    const dco = { proveedorId: "destino-colombia", proveedor: "Destino Colombia", confirmacion: "DC-9", zona: "America/Bogota", emergencia: { telefono: "+57 300 1234567" } };
    const t = deps("2026-12-20T12:05:00Z", [viaje({ solicitud: dco })], { contexto: vi.fn(async () => sinZona) });
    expect(await runTripEmails(t.d)).toMatchObject({ sent: 1 });
    expect(t.send.mock.calls[0][0].text).toContain("+57 300 1234567");
  });

  it("REQ-11789: ni 48 h antes (ya está el de 30/7/2), ni sin pagar, ni sin confirmación del operador", async () => {
    for (const [ahora, o] of [["2026-12-18T12:00:00Z", {}], ["2026-12-19T23:05:00Z", { status: "confirmed" }], ["2026-12-19T23:05:00Z", { solicitud: null }]] as const) {
      expect(await runTripEmails(deps(ahora, [viaje(o)]).d)).toMatchObject({ sent: 0 });
    }
  });

  it("REQ-11789: la línea para escribirle al operador por Mila solo sale con el puente encendido", async () => {
    const off = deps("2026-12-19T23:05:00Z", [viaje()], { puenteOn: false, contexto: vi.fn(async () => sinZona) });
    await runTripEmails(off.d);
    expect(off.send.mock.calls[0][0].text).not.toContain("escribirle a tu operador");
    const on = deps("2026-12-19T23:05:00Z", [viaje()], { puenteOn: true, contexto: vi.fn(async () => sinZona) });
    await runTripEmails(on.d);
    expect(on.send.mock.calls[0][0].text).toContain("escribirle a tu operador");
  });
});
