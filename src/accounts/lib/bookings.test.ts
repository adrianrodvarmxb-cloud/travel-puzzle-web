import { describe, it, expect } from "vitest";
import { accountBookings, type TourBookingRow, type TripRequestRow } from "./bookings";

const now = new Date("2026-11-11T12:00:00Z");
const tour = (o: Partial<TourBookingRow>): TourBookingRow => ({
  refNumber: "R1", manageToken: "tok1", title: "Free tour", eventDate: "2026-12-01 10:00:00", status: "active", paymentStatus: null, price: 0, currency: null, ...o,
});
const req = (o: Partial<TripRequestRow>): TripRequestRow => ({ ref: "TP-1", tripTitle: "Japón", date: "2027-03-10", status: "new", createdAt: new Date("2026-11-01T00:00:00Z"), ...o });

describe("REQ-1593: Mis reservas junta todo lo hecho con el correo", () => {
  it("REQ-1593: tours y solicitudes juntos; próximas primero (la más cercana arriba) y luego las pasadas (la más reciente arriba)", () => {
    const out = accountBookings({
      tours: [tour({ refNumber: "LEJOS", eventDate: "2027-01-05 10:00:00" }), tour({ refNumber: "PASADA", eventDate: "2026-10-01 10:00:00" }), tour({ refNumber: "CERCA", eventDate: "2026-11-20 10:00:00" })],
      requests: [req({ ref: "TP-9", date: "2026-12-15" })],
      now,
    });
    expect(out.map((b) => b.ref)).toEqual(["CERCA", "TP-9", "LEJOS", "PASADA"]);
    expect(out.find((b) => b.ref === "PASADA")?.upcoming).toBe(false);
  });
  it("REQ-1593: cada reserva de tour lleva su enlace de gestión; las solicitudes no tienen enlace", () => {
    const out = accountBookings({ tours: [tour({ manageToken: "abc" })], requests: [req({})], now });
    expect(out.find((b) => b.kind === "tour")?.href).toBe("/reserva/abc");
    expect(out.find((b) => b.kind === "request")?.href).toBeNull();
  });
  it("REQ-1593: estados claros para el cliente", () => {
    const out = accountBookings({
      tours: [tour({ refNumber: "A", status: "canceled" }), tour({ refNumber: "B", paymentStatus: "pending" }), tour({ refNumber: "C" })],
      requests: [req({ ref: "R", status: "quoted" })],
      now,
    });
    const s = Object.fromEntries(out.map((b) => [b.ref, b.statusLabel]));
    expect(s).toEqual({ A: "Cancelada", B: "Pago pendiente", C: "Confirmada", R: "Cotizada" });
  });
  it("REQ-1593: una fecha rota no tumba la lista (queda al final)", () => {
    const out = accountBookings({ tours: [tour({ refNumber: "X", eventDate: null }), tour({ refNumber: "Y" })], requests: [], now });
    expect(out.map((b) => b.ref)).toEqual(["Y", "X"]);
  });
});

describe("REQ-1593: fechas que llegan como objeto Date (D1 crudo) no tumban la página", () => {
  it("REQ-1593: una fecha Date se convierte a texto y se ordena igual", () => {
    const out = accountBookings({
      tours: [tour({ refNumber: "D", eventDate: new Date("2026-12-20T10:00:00Z") as unknown as string })],
      requests: [req({ ref: "S", date: new Date("2027-03-10T00:00:00Z") as unknown as string })],
      now,
    });
    expect(out.map((b) => [b.ref, b.date])).toEqual([["D", "2026-12-20 10:00:00"], ["S", "2027-03-10"]]);
  });
});

describe("REQ-11365: Mi cuenta muestra la reserva de Tangol y Big Bus confirmada con el proveedor", () => {
  const tangol = req({ ref: "SOL-20261212-106D", tripTitle: "Minitrekking", date: "2026-12-20", status: "paid", time: "07:30", hotel: "Hotel Mirador", booking: { provider: "tangol", status: "CONFIRMED", supplierReference: "OX2528", delivery: null } });
  const bigbus = req({ ref: "SOL-20261212-BB01", tripTitle: "Big Bus Nueva York · 24 h", date: "2026-12-22", status: "confirmed", booking: { provider: "bigbus-octo", status: "CONFIRMED", supplierReference: "BB-777", delivery: JSON.stringify({ supplierReference: "BB-777", items: [{ kind: "ticket", qr: "Q1", pdfUrl: "https://x/t1.pdf" }] }) } });

  it("REQ-11365: «Confirmada · <proveedor> <número>» con fecha, hora y punto de encuentro", () => {
    const [b] = accountBookings({ tours: [], requests: [tangol], now, whatsapp: "5215536490320" });
    expect(b.kind).toBe("booking");
    expect(b.statusLabel).toBe("Confirmada · Tangol OX2528");
    expect(b.date).toBe("2026-12-20");
    expect(b.time).toBe("07:30");
    expect(b.meetingPoint).toBe("Hotel Mirador");
  });
  it("REQ-11365: enlace para volver a ver el voucher y boletos de Big Bus", () => {
    const out = accountBookings({ tours: [], requests: [tangol, bigbus], now });
    expect(out[0].voucherHref).toBe("/mi-cuenta/reservas/SOL-20261212-106D/voucher");
    expect(out[1].statusLabel).toBe("Confirmada · Big Bus BB-777");
    expect(out[1].voucherHref).toBe("/mi-cuenta/reservas/SOL-20261212-BB01/voucher");
    expect(out[1].tickets).toEqual([{ label: "Boleto 1 (PDF)", url: "https://x/t1.pdf" }]);
  });
  it("REQ-11365: «Pedir cambio o cancelación» abre WhatsApp con el folio y el número del proveedor; nunca cancela solo", () => {
    const [b] = accountBookings({ tours: [], requests: [tangol], now, whatsapp: "+52 1 55 3649 0320" });
    expect(b.helpHref).toMatch(/^https:\/\/wa\.me\/5215536490320\?text=/);
    const text = decodeURIComponent(b.helpHref!.split("text=")[1]);
    expect(text).toContain("SOL-20261212-106D");
    expect(text).toContain("Tangol OX2528");
    expect(text.toLowerCase()).toContain("cambio o cancelación");
  });
  it("REQ-11365: sin WhatsApp configurado, el botón lleva al canal de ayuda existente (/contacto)", () => {
    const [b] = accountBookings({ tours: [], requests: [tangol], now, whatsapp: null });
    expect(b.helpHref).toBe("/contacto");
  });
  it("REQ-11365: reserva no confirmada por el proveedor sigue como solicitud, sin voucher; cancelada dice «Cancelada»", () => {
    const pend = req({ ref: "A", status: "held", booking: { provider: "tangol", status: "PENDING_REVIEW", supplierReference: null, delivery: null } });
    const att = req({ ref: "B", status: "needs_attention", booking: { provider: "bigbus-octo", status: "CONFIRM_FAILED", supplierReference: null, delivery: null } });
    const can = req({ ref: "C", status: "cancel_refund_pending", booking: { provider: "bigbus-octo", status: "CANCELLED", supplierReference: "BB-1", delivery: null } });
    const out = Object.fromEntries(accountBookings({ tours: [], requests: [pend, att, can], now }).map((b) => [b.ref, b]));
    expect(out.A.statusLabel).toBe("Tarjeta retenida");
    expect(out.A.voucherHref ?? null).toBeNull();
    expect(out.B.statusLabel).toBe("Estamos confirmando tu reserva");
    expect(out.C.statusLabel).toBe("Cancelada · Big Bus BB-1");
    expect(out.C.voucherHref ?? null).toBeNull();
  });
  it("REQ-11365: un delivery roto no tumba la lista", () => {
    const roto = req({ ref: "R", booking: { provider: "bigbus-octo", status: "CONFIRMED", supplierReference: "X", delivery: "{no json" } });
    expect(accountBookings({ tours: [], requests: [roto], now })[0].tickets).toEqual([]);
  });
});

describe("REQ-11667: «Completar datos para el operador» en Mis reservas", () => {
  const req = { ref: "SOL-1", tripTitle: "China clásica", date: "2027-03-10", status: "held", createdAt: new Date("2026-12-11") };
  it("REQ-11667: solo la solicitud con datos pendientes lleva el enlace a su formulario", () => {
    const [con] = accountBookings({ tours: [], requests: [{ ...req, datosPendientes: true }], now: new Date("2026-12-19") });
    expect(con.datosHref).toBe("/mi-cuenta/reservas/SOL-1/datos");
    const [sin] = accountBookings({ tours: [], requests: [req], now: new Date("2026-12-19") });
    expect(sin.datosHref).toBeUndefined();
  });
});
