import { describe, it, expect, vi } from "vitest";
import { createTangolReserveDeps, type ReserveIo } from "./booking-deps";
import { reserveAfterHold } from "./booking";
import { travellersMachineLine } from "@/booking/lib/tangol-travellers";
import type { MakeBookingInput, MakeBookingResult } from "./lib/booking";

const req = {
  id: "req_1", ref: "TP-1001", kind: "reserva", date: "2027-01-15", optionId: "68", optionName: "Regular",
  adults: 1, children: 0, infants: 0, email: "ana@example.com", phone: "", hotel: "", comments: "", language: "es",
  notes: `Reserva de Tangol por API (tour 1234, opción 68).\n${travellersMachineLine([{ kind: "adult", firstName: "Ana", lastName: "Prueba", age: null }])}`,
};

function io(o: Partial<ReserveIo> = {}) {
  const rows = new Map<string, Record<string, unknown>>();
  const base: ReserveIo = {
    findRequest: vi.fn(async (ref: string) => (ref === req.ref ? req : null)),
    findHeldPaymentId: vi.fn(async () => "pay_1"),
    insertClaim: vi.fn(async (row) => { if (rows.has(row.uuid)) return false; rows.set(row.uuid, { ...row }); return true; }),
    updateBooking: vi.fn(async (uuid, data) => { rows.set(uuid, { ...rows.get(uuid), ...data }); }),
    ...o,
  };
  return { io: base, rows };
}
const confirmed: MakeBookingResult = { outcome: "confirmed", bookingReference: "TP-1001", bookingConfirmation: "TG-9", currency: "USD", totalRackAmount: 100, modoTest: true, tours: [], error: null };

function make(o: { enabled?: boolean; io?: ReserveIo; real?: boolean } = {}) {
  const t = io();
  const api = { makeBooking: vi.fn(async () => confirmed), getBookingDetails: vi.fn(), getTourRates: vi.fn(async () => ({ options: [{ code: "68", startTime: "09:00" }], rates: [{ option: "68", serviceId: 275083 }] })) }; // REQ-11300
  const settle = vi.fn(async () => ({ ok: true as const, result: "captured" as const, centavos: 1 }));
  const sendTeam = vi.fn(async () => undefined);
  const deps = createTangolReserveDeps({ enabled: o.enabled ?? true, io: o.io ?? t.io, api, settle, sendTeam, ...(o.real === undefined ? {} : { real: o.real }) });
  return { deps, api, settle, sendTeam, rows: t.rows, io: o.io ?? t.io };
}

describe("REQ-10566: dependencias de la reserva automática de Tangol (PR 4c-ii)", () => {
  it("REQ-10566: carga la solicitud, aparta una sola vez en OctoBooking (provider tangol) y guarda la confirmación", async () => {
    const m = make();
    const r = await reserveAfterHold("TP-1001", m.deps);
    expect(r).toEqual({ ok: true, result: "captured", bookingConfirmation: "TG-9" });
    expect(m.io.insertClaim).toHaveBeenCalledWith(expect.objectContaining({
      uuid: "tangol:TP-1001", provider: "tangol", requestId: "req_1", paymentId: "pay_1", productId: "1234", optionId: "68", availabilityId: "2027-01-15", status: "RESERVING",
    }));
    expect(m.rows.get("tangol:TP-1001")).toMatchObject({ status: "CONFIRMED", supplierReference: "TG-9", delivery: JSON.stringify({ modoTest: true }) });
    expect(m.settle).toHaveBeenCalledWith(expect.objectContaining({ ref: "TP-1001", action: "capture" }));
  });

  it("REQ-10566: un webhook repetido no llama dos veces a MakeBooking", async () => {
    const m = make();
    await reserveAfterHold("TP-1001", m.deps);
    const again = createTangolReserveDeps({ enabled: true, io: m.io, api: m.api, settle: m.settle, sendTeam: m.sendTeam });
    expect(await reserveAfterHold("TP-1001", again)).toEqual({ ok: false, code: "duplicate" });
    expect(m.api.makeBooking).toHaveBeenCalledTimes(1);
  });

  it("REQ-10566: sin pago retenido no aparta ni llama a Tangol", async () => {
    const t = io({ findHeldPaymentId: vi.fn(async () => null) });
    const m = make({ io: t.io });
    expect(await reserveAfterHold("TP-1001", m.deps)).toEqual({ ok: false, code: "not_tangol" });
    expect(m.api.makeBooking).not.toHaveBeenCalled();
  });

  it("REQ-10566: solicitud que no es de Tangol → not_tangol", async () => {
    const m = make();
    expect(await reserveAfterHold("TP-9999", m.deps)).toEqual({ ok: false, code: "not_tangol" });
    expect(m.io.insertClaim).not.toHaveBeenCalled();
  });

  it("REQ-10566: el aviso al equipo va por el correo del equipo con texto y html escapado", async () => {
    const m = make();
    await m.deps.notifyTeam({ subject: "Tangol TP-1001: revisar", text: "a <b> & c" });
    expect(m.sendTeam).toHaveBeenCalledWith({ subject: "Tangol TP-1001: revisar", text: "a <b> & c", html: "<p>a &lt;b&gt; &amp; c</p>" });
  });

  it("REQ-10566: apagada, enabled queda en false", () => {
    expect(make({ enabled: false }).deps.enabled).toBe(false);
  });
});

describe("REQ-10566: gancho del webhook con TANGOL_RESERVA_AUTO_ENABLED", () => {
  it("REQ-10566: apagada (o cualquier valor que no sea \"true\") no agrega afterHeld", async () => {
    const { tangolHeldHookFromEnv } = await import("./booking-deps");
    const load = vi.fn();
    expect(tangolHeldHookFromEnv({}, load)).toEqual({});
    expect(tangolHeldHookFromEnv({ TANGOL_RESERVA_AUTO_ENABLED: "false" }, load)).toEqual({});
    expect(load).not.toHaveBeenCalled();
  });

  it("REQ-10566: encendida, afterHeld corre la reserva con las dependencias reales", async () => {
    const { tangolHeldHookFromEnv } = await import("./booking-deps");
    const m = make();
    const hook = tangolHeldHookFromEnv({ TANGOL_RESERVA_AUTO_ENABLED: "true" }, async () => m.deps);
    expect(await hook.afterHeld!("TP-1001")).toEqual({ ok: true, result: "captured", bookingConfirmation: "TG-9" });
  });
});

describe("REQ-11300: la reserva real va con el formato que Tangol confirma", () => {
  it("REQ-11300: antes de reservar consulta las tarifas y manda el id del servicio, Sgl, cotización y CUENTA", async () => {
    const m = make();
    await reserveAfterHold(req.ref, m.deps);
    expect(m.api.getTourRates).toHaveBeenCalledWith({ tourId: 1234, languageCode: "ESP", currency: "USD" });
    const sent = (m.api.makeBooking.mock.calls as unknown as [MakeBookingInput][])[0][0];
    expect(sent.tour).toMatchObject({ tourId: 275083, type: 4, optionIn: "none", paxIn: "sgl", time: "09:00" });
    expect(sent.tour.tangolFormat).toMatchObject({ resellerId: "CUENTA", supplierId: "0", externalReference: "TP-1001" });
    expect(sent.tour.quotationDate).toMatch(/-03:00$/);
  });
  it("REQ-11300: sin id de servicio en las tarifas no reserva: queda en revisión, sin cobrar", async () => {
    const m = make();
    m.api.getTourRates.mockResolvedValueOnce({ options: [], rates: [] });
    const r = await reserveAfterHold(req.ref, m.deps);
    expect(m.api.makeBooking).not.toHaveBeenCalled();
    expect(r).toEqual({ ok: false, code: "review" });
  });
});

describe("REQ-11304: la reserva automática pide reserva real, no ModoTest", () => {
  it("REQ-11304: con real=true la carga lleva modoTest:false (la pasarela decide con TANGOL_BOOKING_LIVE)", async () => {
    const m = make({ real: true });
    await reserveAfterHold(req.ref, m.deps);
    const sent = (m.api.makeBooking.mock.calls as unknown as [MakeBookingInput][])[0][0];
    expect(sent.modoTest).toBe(false);
  });
  it("REQ-11304: sin real, no se pide reserva real (ModoTest)", async () => {
    const m = make();
    await reserveAfterHold(req.ref, m.deps);
    const sent = (m.api.makeBooking.mock.calls as unknown as [MakeBookingInput][])[0][0];
    expect(sent.modoTest).toBeUndefined();
  });
});

describe("REQ-11312: una reserva real respondida en ModoTest no se cobra", () => {
  it("REQ-11312: con real=true y respuesta ModoTest=true queda en revisión y la tarjeta sigue retenida", async () => {
    const m = make({ real: true });
    const r = await reserveAfterHold(req.ref, m.deps);
    expect(r).toEqual({ ok: false, code: "review" });
    expect(m.settle).not.toHaveBeenCalled();
    expect(m.rows.get("tangol:TP-1001")).toMatchObject({ status: "PENDING_REVIEW" });
    expect(m.sendTeam).toHaveBeenCalledWith(expect.objectContaining({ text: expect.stringContaining("TANGOL_BOOKING_LIVE") }));
  });
  it("REQ-11312: con real=true y respuesta ModoTest=false sí cobra", async () => {
    const m = make({ real: true });
    m.api.makeBooking.mockResolvedValueOnce({ ...confirmed, modoTest: false });
    const r = await reserveAfterHold(req.ref, m.deps);
    expect(r).toEqual({ ok: true, result: "captured", bookingConfirmation: "TG-9" });
  });
});

describe("REQ-11325: cableado del voucher al cliente", () => {
  it("REQ-11325: al cobrar, el cliente recibe el correo con la confirmación de Tangol, la hora y el plazo de las tarifas, en su idioma", async () => {
    const t = io({ findRequest: vi.fn(async () => ({ ...req, tripTitle: "City tour", firstName: "Ana", time: "", hotel: "Hotel Madero", language: "en" })) });
    const sendCustomer = vi.fn(async (_m: { to: string; subject: string; html: string; text: string }) => undefined);
    const api = {
      makeBooking: vi.fn(async () => ({ ...confirmed, modoTest: false })), getBookingDetails: vi.fn(),
      getTourRates: vi.fn(async () => ({ options: [{ code: "68", startTime: "09:00", hoursCancelation: 48 }], rates: [{ option: "68", serviceId: 275083 }] })),
    };
    const settle = vi.fn(async () => ({ ok: true as const, result: "captured" as const, centavos: 123400 }));
    const deps = createTangolReserveDeps({ enabled: true, io: t.io, api, settle, sendTeam: vi.fn(async () => undefined), sendCustomer, voucher: { logoUrl: "https://tp.test/l.png", siteUrl: "https://tp.test", whatsapp: "+52 55 1111 2222" } });
    expect(await reserveAfterHold("TP-1001", deps)).toEqual({ ok: true, result: "captured", bookingConfirmation: "TG-9" });
    expect(sendCustomer).toHaveBeenCalledTimes(1);
    const m = sendCustomer.mock.calls[0][0];
    expect(m.to).toBe("ana@example.com");
    expect(m.subject).toContain("Your booking is confirmed");
    for (const s of ["TG-9", "City tour", "09:00", "48 hours before", "MXN $1,234", "Hotel Madero", "TP-1001"]) expect(m.text, s).toContain(s);
    expect(`${m.text} ${m.html}`).not.toMatch(/neto|comisi|reseller/i);
  });

  it("REQ-11325: sin sendCustomer (cableado viejo) no hay notifyCustomer y todo sigue igual", async () => {
    const m = make();
    expect(m.deps.notifyCustomer).toBeUndefined();
    expect(await reserveAfterHold("TP-1001", m.deps)).toEqual({ ok: true, result: "captured", bookingConfirmation: "TG-9" });
  });
});

describe("REQ-11357 / REQ-11358: el voucher cableado lleva la ficha y el .ics", () => {
  it("REQ-11358: con contexto de la ficha, el correo lleva el punto de encuentro y el .ics adjunto en UTC", async () => {
    const t = io({ findRequest: vi.fn(async () => ({ ...req, tripTitle: "City tour", firstName: "Ana", lastName: "Prueba", time: "09:00", tripId: "tour_1", optionName: "Regular sin traslado" })) });
    const sendCustomer = vi.fn(async (_m: { to: string; subject: string; html: string; text: string; attachments?: { filename: string; content: string }[] }) => undefined);
    const api = { makeBooking: vi.fn(async () => confirmed), getBookingDetails: vi.fn(), getTourRates: vi.fn(async () => ({ options: [{ code: "68", startTime: "09:00", hoursCancelation: 48 }], rates: [{ option: "68", serviceId: 1 }] })) };
    const contextoVoucher = vi.fn(async () => ({ zona: "America/Argentina/Buenos_Aires", detalle: { puntoEncuentro: "Florida 165", mapsUrl: "https://www.google.com/maps/search/?api=1&query=Florida+165", duracionMin: 120, duracion: "2 h", idiomas: "Español", queLlevar: [], horasCancelacion: 48, ciudad: "Buenos Aires", pais: "AR", proveedor: "tangol", recogida: false } }));
    const deps = createTangolReserveDeps({ enabled: true, io: t.io, api, settle: vi.fn(async () => ({ ok: true as const, result: "captured" as const, centavos: 100 })), sendTeam: vi.fn(async () => undefined), sendCustomer, voucher: { logoUrl: "https://tp.test/l.png", siteUrl: "https://tp.test" }, contextoVoucher, organizerEmail: "reservas@tp.test" });
    await reserveAfterHold("TP-1001", deps);
    expect(contextoVoucher).toHaveBeenCalledWith({ tripId: "tour_1", optionId: "68", lang: "es" });
    const m = sendCustomer.mock.calls[0][0];
    expect(m.text).toContain("Punto de encuentro: Florida 165");
    const ics = new TextDecoder().decode(Uint8Array.from(atob(m.attachments![0].content), (c) => c.charCodeAt(0)));
    expect(ics).toContain("DTSTART:20270115T120000Z");
    expect(ics).toContain("ORGANIZER;CN=Travel Puzzle:mailto:reservas@tp.test");
  });
  it("REQ-11357: si la ficha falla, el voucher sale igual (sin punto de encuentro)", async () => {
    const t = io({ findRequest: vi.fn(async () => ({ ...req, tripTitle: "City tour", firstName: "Ana", time: "09:00", tripId: "tour_1" })) });
    const sendCustomer = vi.fn(async (_m: { to: string; subject: string; html: string; text: string }) => undefined);
    const api = { makeBooking: vi.fn(async () => confirmed), getBookingDetails: vi.fn(), getTourRates: vi.fn(async () => ({ options: [{ code: "68", startTime: "09:00" }], rates: [{ option: "68", serviceId: 1 }] })) };
    const deps = createTangolReserveDeps({ enabled: true, io: t.io, api, settle: vi.fn(async () => ({ ok: true as const, result: "captured" as const, centavos: 100 })), sendTeam: vi.fn(async () => undefined), sendCustomer, voucher: { logoUrl: "https://tp.test/l.png", siteUrl: "https://tp.test" }, contextoVoucher: vi.fn(async () => { throw new Error("D1"); }) });
    await reserveAfterHold("TP-1001", deps);
    expect(sendCustomer).toHaveBeenCalledTimes(1);
    expect(sendCustomer.mock.calls[0][0].text).toContain("TG-9");
  });
});

describe("REQ-11415: aviso «confirmada» a Mila en la compra de Tangol", () => {
  it("REQ-11415: al cobrar, junto al voucher, Mila recibe el folio, la confirmación de Tangol, la hora y el teléfono", async () => {
    const t = io({ findRequest: vi.fn(async () => ({ ...req, phone: "+52 555 000 0001", tripTitle: "City tour", firstName: "Ana", time: "", language: "es" })) });
    const sendCustomer = vi.fn(async (_m: { to: string; subject: string; html: string; text: string }) => undefined);
    const avisarMila = vi.fn(async (_c: object) => ({ enviado: true }));
    const api = { makeBooking: vi.fn(async () => confirmed), getBookingDetails: vi.fn(), getTourRates: vi.fn(async () => ({ options: [{ code: "68", startTime: "09:00" }], rates: [{ option: "68", serviceId: 275083 }] })) };
    const deps = createTangolReserveDeps({ enabled: true, io: t.io, api, settle: vi.fn(async () => ({ ok: true as const, result: "captured" as const, centavos: 100 })), sendTeam: vi.fn(async () => undefined), sendCustomer, voucher: { logoUrl: "https://tp.test/l.png", siteUrl: "https://tp.test" }, avisarMila });
    await reserveAfterHold("TP-1001", deps);
    expect(sendCustomer).toHaveBeenCalledTimes(1);
    expect(avisarMila).toHaveBeenCalledTimes(1);
    expect(avisarMila.mock.calls[0][0]).toMatchObject({ estado: "confirmada", folio: "TP-1001", confirmacion: "TG-9", telefono: "+525550000001", hora: "09:00", fecha: "2027-01-15", cobrado: true });
  });
  it("REQ-11415: sin teléfono no se llama a Mila y el voucher sale igual", async () => {
    const sendCustomer = vi.fn(async (_m: { to: string; subject: string; html: string; text: string }) => undefined);
    const avisarMila = vi.fn(async () => ({}));
    const t = io();
    const api = { makeBooking: vi.fn(async () => confirmed), getBookingDetails: vi.fn(), getTourRates: vi.fn(async () => ({ options: [{ code: "68", startTime: "09:00" }], rates: [{ option: "68", serviceId: 275083 }] })) };
    const deps = createTangolReserveDeps({ enabled: true, io: t.io, api, settle: vi.fn(async () => ({ ok: true as const, result: "captured" as const, centavos: 100 })), sendTeam: vi.fn(async () => undefined), sendCustomer, voucher: { logoUrl: "https://tp.test/l.png", siteUrl: "https://tp.test" }, avisarMila });
    await reserveAfterHold("TP-1001", deps);
    expect(sendCustomer).toHaveBeenCalledTimes(1);
    expect(avisarMila).not.toHaveBeenCalled();
  });
});
