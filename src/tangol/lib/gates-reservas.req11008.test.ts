// REQ-11008 (lote 05): gates G1–G11 del plan de reservas de Tangol (firma del PO del 14-11-2026 en #553), probados
// contra el código que los implementa. npx vitest run src/tangol/lib/gates-reservas.req11008-l05.test.ts
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { decideAfterDetails, decideAfterMake, type SentBooking } from "./booking-decision";
import type { BookingDetailsResult, MakeBookingResult } from "./booking";
import { decideAfterCancel, tangolCancelWindow } from "./cancel-decision";
import { mensajeCancelacion } from "./cancel-mensaje";
import { voucherTangol, type VoucherTangolInput } from "./voucher";
import { buildCheckoutParams, chargeAmount } from "@/payments/lib/checkout";
import { holdApplies } from "@/payments/lib/hold";
import { payCurrency, priceChanged, seenTotal, tangolRequestRow } from "@/booking/lib/tangol-purchase";
import { checkTravellers, tangolDetailsFromForm, tangolDetailsModel } from "@/booking/lib/tangol-details";
import { tangolSteps } from "@/booking/lib/tangol-steps";
import type { TangolRates } from "./schemas";
import { makeBookingRequest as makeRaw, cancelBookingRequest as cancelRaw } from "../../../gateway/lib/tangol-booking.js";

// La pasarela es JS: se lee el cuerpo que arma (sin tipos estrictos).
type Armado = { ok: boolean; body?: { ModoTest?: boolean } };
const makeBookingRequest = (p: unknown, o: { live?: boolean }) => makeRaw(p, o) as unknown as Armado & { body: { ModoTest: boolean } };
const cancelBookingRequest = (p: unknown, o: { live?: boolean }) => cancelRaw(p, o) as unknown as Armado & { body: { ModoTest: boolean } };

const sent: SentBooking = { date: "2027-01-15", adults: 2, children: 1, infants: 0 };
const make = (o: Partial<MakeBookingResult>): MakeBookingResult => ({
  outcome: "doubtful", bookingReference: "TP-1001", bookingConfirmation: null, currency: "USD", totalRackAmount: 150, modoTest: true, tours: [], error: null, ...o,
});
const details = (o: Partial<BookingDetailsResult>): BookingDetailsResult => ({
  status: "unknown", bookingReference: "TP-1001", bookingConfirmation: null, travelDate: null, total: null, currency: null, adu: null, child: null, inf: null, tours: [], ...o,
});

const rates: TangolRates = {
  tourId: 2490, currency: "USD", discarded: 0,
  options: [{ code: "A", description: "Salida de mañana", startTime: "08:00", minRate: null, hoursBooking: 24, hoursCancelation: 48, operationDaysRaw: null }],
  rates: [{ option: "A", currency: "USD", paxFrom: 1, paxTo: 10, rackAdult: 100, rackChild: 50, rackInfant: 0, validFrom: "2026-12-01", validTo: "2027-03-31" }],
  blackouts: [],
};
const ages = { childFrom: 3, childTo: 11 };
const query = { fecha: "2026-12-02", opcion: "A", adultos: "2", ninos: "1", bebes: "0" };
const pasos = () => tangolSteps({ rates, today: "2026-11-28", now: new Date("2026-11-28T15:00:00Z"), months: 2, lang: "es", slug: "tour-ejemplo", query, ages, fx: { USD: 18.5, EUR: 21, date: "2026-12-11" } });
const forma = {
  slug: "tour-ejemplo", fecha: "2026-12-02", opcion: "A", adultos: "2", ninos: "1", bebes: "0", idioma: "es",
  nombre: "Ana", apellido: "Pérez", correo: "ana@example.com", telefono: "+52 55 1234 5678",
  viajero_0_tipo: "adult", viajero_0_nombre: "Ana", viajero_0_apellido: "Pérez", viajero_0_nacimiento: "1988-03-04",
  viajero_1_tipo: "adult", viajero_1_nombre: "Luis", viajero_1_apellido: "Pérez", viajero_1_nacimiento: "1988-03-04",
  viajero_2_tipo: "child", viajero_2_nombre: "Sofía", viajero_2_apellido: "Pérez", viajero_2_nacimiento: "1988-03-04", viajero_2_edad: "7",
  hotel: "", comentarios: "",
  tutor: "on", // REQ-11410: con un menor, la confirmación del tutor es obligatoria
};

// REQ-10547
describe("REQ-10547: G1 = B, retención en la tarjeta y captura solo si Tangol confirma", () => {
  it("REQ-10547: una reserva con precio abre Stripe con captura manual y solo se captura con la confirmación de Tangol; si rechaza, se libera", () => {
    expect(holdApplies({ holdFlag: "true", stripeFlag: "true", kind: "reserva", estimate: 250 })).toBe(true);
    const p = buildCheckoutParams({ paymentId: "p1", requestId: "r1", ref: "SOL-1", tripTitle: "Tour", kind: "total", centavos: 460000, email: "a@b.mx", siteUrl: "https://x.mx", expiresAt: 1, manualCapture: true });
    expect(p["payment_intent_data[capture_method]"]).toBe("manual");
    expect(decideAfterMake(make({ outcome: "confirmed", bookingConfirmation: "TG-1" }), sent).action).toBe("capture");
    expect(decideAfterMake(make({ outcome: "rejected" }), sent).action).toBe("release");
  });
});

// REQ-10548
describe("REQ-10548: G2 = B, cobro en MXN con tipo de cambio y colchón; Tangol en USD", () => {
  it("REQ-10548: un total en USD se cobra en pesos (Stripe en mxn) con el tipo de cambio más el colchón, redondeado hacia arriba", () => {
    const c = chargeAmount(250, "USD", { USD: 18.5, EUR: 21, date: "2026-12-11" }, 3);
    expect(c).not.toBeNull();
    expect(c!.fxRate).toBe(18.5);
    expect(c!.centavos).toBe(Math.ceil(250 * 18.5 * 1.03) * 100);
    expect(c!.centavos).toBeGreaterThan(250 * 18.5 * 100);
    expect(chargeAmount(250, "USD", null, 3)).toBeNull(); // sin tipo de cambio no se cobra a ciegas
    expect(payCurrency("usd")).toBe("USD");
    const p = buildCheckoutParams({ paymentId: "p1", requestId: "r1", ref: "SOL-1", tripTitle: "Tour", kind: "total", centavos: c!.centavos, email: "a@b.mx", siteUrl: "https://x.mx", expiresAt: 1 });
    expect(p["line_items[0][price_data][currency]"]).toBe("mxn");
  });
});

// REQ-10549
describe("REQ-10549: G3 = A, si MakeBooking falla tras retener se libera; ante respuesta dudosa, primero GetBookingDetails", () => {
  it("REQ-10549: rechazada → liberar; dudosa o sin respuesta → consultar; la consulta cancelada libera y la que no aclara va a revisión", () => {
    expect(decideAfterMake(make({ outcome: "rejected", error: { code: "E1", message: "Sin cupo" } }), sent)).toEqual({ action: "release", reason: "Tangol rechazó la reserva: E1 Sin cupo" });
    expect(decideAfterMake(make({ outcome: "doubtful" }), sent)).toEqual({ action: "lookup" });
    expect(decideAfterMake(null, sent)).toEqual({ action: "lookup" });
    expect(decideAfterDetails(details({ status: "canceled" }), sent).action).toBe("release");
    expect(decideAfterDetails(null, sent).action).toBe("review");
  });
});

// REQ-10550
describe("REQ-10550: G4 = A, voucher de Travel Puzzle con el operador Tangol Tours y el BookingConfirmation", () => {
  const base: VoucherTangolInput = {
    lang: "es", ref: "SOL-20261212-A1B2", firstName: "Ana", tourTitle: "City tour", optionName: "Regular",
    date: "2027-01-15", time: "09:00", adults: 2, children: 1, infants: 0, travellers: [{ firstName: "Ana", lastName: "Prueba" }],
    bookingConfirmation: "TG-123456", pickUpLocation: null, pickUpTime: null,
    centavos: 180050, hoursCancelation: 48, logoUrl: "https://tp.test/logo.png", siteUrl: "https://travelpuzzle.com.mx", whatsapp: "+52 55 1234 5678",
  };
  it("REQ-10550: el voucher sale con la marca Travel Puzzle y su folio, «Servicio operado en destino por: Tangol Tours» (literal del dictamen, REQ-11133) y la confirmación de Tangol", () => {
    const v = voucherTangol(base);
    expect(v.subject).toMatch(/^Travel Puzzle \//);
    expect(v.text).toContain("Folio Travel Puzzle: SOL-20261212-A1B2");
    expect(v.text).toContain("Servicio operado en destino por: Tangol Tours");
    expect(v.text).toContain("Confirmación de Tangol: TG-123456");
  });
});

// REQ-10551
describe("REQ-10551: G5 = B, CancelBooking automático y reembolso en un clic del equipo", () => {
  it("REQ-10551: dentro del plazo de HoursCancelation se cancela en automático; fuera o sin plazo, con asesor; cancelada, el reembolso lo dispara el equipo", () => {
    const b = { status: "CONFIRMED", bookingConfirmation: "TG-1", tourDate: "2027-01-15", hoursCancelation: 48 };
    expect(tangolCancelWindow(b, new Date("2027-01-10T00:00:00Z"))).toEqual({ action: "cancel", deadline: "2027-01-13T00:00:00.000Z" });
    expect(tangolCancelWindow(b, new Date("2027-01-14T00:00:00Z"))).toEqual({ action: "advisor", reason: "out_of_window" });
    expect(tangolCancelWindow({ ...b, hoursCancelation: null }, new Date("2027-01-10T00:00:00Z"))).toEqual({ action: "advisor", reason: "no_window" });
    expect(decideAfterCancel({ outcome: "canceled", totalCancelAmount: 20, currency: "USD" } as never)).toEqual({ action: "canceled", totalCancelAmount: 20, currency: "USD" });
    expect(mensajeCancelacion({ ok: true, result: "canceled" }).texto).toMatch(/el reembolso lo haces/);
  });
});

// REQ-10552
describe("REQ-10552: G6 = A, ModoTest forzado en la pasarela salvo TANGOL_BOOKING_LIVE", () => {
  const body = {
    idempotencyKey: "k1", bookingReference: "TP-1", languageCode: "ENG", currency: "USD", adu: 1, contactEmail: "r@travelpuzzle.com.mx",
    travellers: [{ ageBand: "ADU", firstName: "A", lastName: "B" }],
    tours: [{ type: 4, tourId: "275083", tourDate: "2026-12-14T09:00:00-03:00", currency: 1, sgl: 1, resellerId: "TP" }],
  };
  it("REQ-10552: sin live, MakeBooking y CancelBooking van con ModoTest=true aunque el sitio pida real; con live, solo con modoTest:false explícito", () => {
    expect(makeBookingRequest({ ...body, modoTest: false }, {}).body.ModoTest).toBe(true);
    expect(makeBookingRequest({ ...body, modoTest: false }, { live: true }).body.ModoTest).toBe(false);
    expect(makeBookingRequest(body, { live: true }).body.ModoTest).toBe(true);
    const cancel = { bookingReference: "TP-1", bookingConfirmation: "C-1", languageCode: 0, currency: "USD", comments: "" };
    expect(cancelBookingRequest({ ...cancel, modoTest: false }, {}).body.ModoTest).toBe(true);
  });
});

// REQ-10554
describe("REQ-10554: G8 = B, datos mínimos del viajero", () => {
  it("REQ-10554: titular con contacto, nombre y apellido por viajero, edad de los niños y hotel solo si la opción recoge", () => {
    const r = tangolDetailsFromForm(forma);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.holder).toEqual({ firstName: "Ana", lastName: "Pérez", email: "ana@example.com", phone: "+52 55 1234 5678" });
    expect(r.value.travellers.every((t) => t.firstName && t.lastName)).toBe(true);
    expect(checkTravellers(r.value, { ages, pickup: false })).toEqual({ ok: true });
    expect(checkTravellers(r.value, { ages, pickup: true })).toEqual({ ok: false, code: "hotel" });
    const sinEdad = { ...r.value, travellers: r.value.travellers.map((t) => (t.kind === "child" ? { ...t, age: null } : t)) };
    expect(checkTravellers(sinEdad, { ages, pickup: false })).toEqual({ ok: false, code: "child-age" });
    expect(tangolDetailsFromForm({ ...forma, correo: "ana" })).toEqual({ ok: false, code: "datos" });
  });
});

// REQ-10555
describe("REQ-10555: G9 = B, leyenda visible de transferencia a Uruguay y Argentina con liga al aviso, sin casilla", () => {
  it("REQ-10555: el paso «tus datos» trae la leyenda con Tangol Tours, Uruguay, Argentina y la liga a /privacidad", () => {
    const m = tangolDetailsModel({ tangol: pasos(), lang: "es", slug: "tour-ejemplo", query });
    expect(m).not.toBeNull();
    expect(m!.legend.text).toMatch(/Tangol Tours.*Uruguay y Argentina/);
    expect(m!.legend.privacyHref).toBe("/privacidad");
    expect(JSON.stringify(m)).not.toMatch(/checkbox|casilla/i);
  });
});

// REQ-10556
describe("REQ-10556: G10 = A, re-cotizar antes de pagar", () => {
  it("REQ-10556: si el total re-cotizado difiere del que vio el cliente (o no llegó), se marca precio cambiado y no se cobra", () => {
    expect(priceChanged(seenTotal("250.00"), 250)).toBe(false);
    expect(priceChanged(seenTotal("250.00"), 251)).toBe(true);
    expect(priceChanged(seenTotal("abc"), 250)).toBe(true);
    expect(priceChanged(null, 250)).toBe(true);
  });
});

// REQ-10557
describe("REQ-10557: G11 = A, la reserva vive en TripRequest + Payment + OctoBooking, sin tabla nueva", () => {
  it("REQ-10557: la fila de TripRequest de Tangol es una «reserva» con la opción y el total, y ninguna migración crea TangolBooking", () => {
    const r = tangolDetailsFromForm(forma);
    if (!r.ok) throw new Error("forma");
    const row = tangolRequestRow({ input: r.value, tour: { id: "t1", slug: "tour-ejemplo", title: "Tour", externalId: 2490, ages }, option: { code: "A", name: "Mañana", startTime: "08:00" }, quote: { total: 250, currency: "USD" }, id: "req1", ref: "SOL-1", at: new Date("2026-12-01T12:00:00Z") });
    expect(row).toMatchObject({ kind: "reserva", optionId: "A", estimate: 250, currency: "USD", adults: 2, children: 1 });
    for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql"))) {
      expect(readFileSync(`migrations/${f}`, "utf8"), f).not.toMatch(/CREATE TABLE[^;]*"?TangolBooking"?/i);
    }
  });
});
