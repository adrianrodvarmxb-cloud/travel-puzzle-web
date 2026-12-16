import { describe, it, expect } from "vitest";
import { buildCancelCustomerEmail, buildConfirmingCustomerEmail, buildTicketEmail } from "./ticket-email";

const info = { ref: "SOL-20261112-AB12", title: "Bus turístico en Nueva York", date: "2026-12-01", pax: "2 Adult", firstName: "Ana", logoUrl: "https://x.test/logo.png" };

describe("correo del boleto", () => {
  it("REQ-3420: lleva el código, el PDF y la referencia del operador debajo de cada código", () => {
    const m = buildTicketEmail(info, { supplierReference: "BB-K3RM568F", items: [{ kind: "voucher", qr: "BB-K3RM568F", pdfUrl: "https://example.test/v.pdf" }] });
    expect(m.subject).toBe("Travel Puzzle / Tu boleto · SOL-20261112-AB12");
    expect(m.html).toContain("https://example.test/v.pdf");
    expect(m.html).toContain("Ref. BB-K3RM568F");
    expect(m.text).toContain("Código: BB-K3RM568F (Ref. BB-K3RM568F) · PDF: https://example.test/v.pdf");
  });

  it("REQ-3420: un boleto por persona cuando el método es TICKET", () => {
    const m = buildTicketEmail(info, { supplierReference: "R", items: [{ kind: "ticket", qr: "T-1", pdfUrl: null }, { kind: "ticket", qr: "T-2", pdfUrl: null }] });
    expect(m.text).toContain("Boleto 1: T-1");
    expect(m.text).toContain("Boleto 2: T-2");
  });

  it("REQ-3420: escapa lo que viene de fuera", () => {
    const m = buildTicketEmail({ ...info, title: "<script>x</script>" }, { supplierReference: null, items: [] });
    expect(m.html).not.toContain("<script>x</script>");
  });

  it("REQ-3421: la cancelación no promete monto ni plazo de reembolso", () => {
    const m = buildCancelCustomerEmail(info);
    expect(m.text).toContain("te reembolsamos el total de lo que pagaste, en pesos"); // REQ-11403
    expect(m.text).not.toMatch(/\d+ ?(días|%)/);
  });
});

describe("REQ-11368: boleto de Big Bus completo, como el voucher de Tangol", () => {
  const d = { supplierReference: "BB-1", items: [{ kind: "voucher" as const, qr: "BB-1", pdfUrl: null }] };
  it("REQ-11368: fecha larga, política de cancelación y tarjeta de ayuda con WhatsApp y el folio (es)", () => {
    const m = buildTicketEmail({ ...info, whatsapp: "5215536490320" }, d);
    expect(m.text).toContain("martes 1 de diciembre de 2026");
    expect(m.text).not.toContain("Fecha: 2026-12-01");
    expect(m.text).toContain("Cancelaciones y cambios");
    expect(m.text).toContain("Mis reservas");
    expect(m.html).toContain("https://wa.me/5215536490320?text=");
    expect(decodeURIComponent(m.html.split("wa.me/5215536490320?text=")[1].split('"')[0])).toContain("SOL-20261112-AB12");
    expect(m.text).not.toMatch(/reembolso (total|completo)/i);
  });
  it("REQ-11368: en inglés si la compra fue en inglés", () => {
    const m = buildTicketEmail({ ...info, lang: "en" }, d);
    expect(m.subject).toBe("Travel Puzzle / Your ticket · SOL-20261112-AB12");
    expect(m.text).toContain("Tuesday, December 1, 2026");
    expect(m.text).toContain("Cancellations and changes");
    expect(m.html).toContain('lang="en"');
  });
});

describe("REQ-11367: pago recibido mientras Big Bus confirma", () => {
  it("REQ-11367: «Estamos confirmando tu boleto», sin prometer reembolso ni plazo", () => {
    const m = buildConfirmingCustomerEmail({ ref: "SOL-1", title: "Big Bus NY", firstName: "Ana", logoUrl: "https://x/logo.png", whatsapp: "5215536490320" });
    expect(m.subject).toBe("Travel Puzzle / Estamos confirmando tu boleto · SOL-1");
    expect(m.text).toContain("Recibimos tu pago");
    // REQ-11178: el prellenado de Mila lleva el folio («SOL-1%20…» en la URL); la regla de copy se revisa sin las URL.
    expect(m.text.replace(/https:\/\/\S+/g, "")).not.toMatch(/reembols|\d+ ?(horas|días|%)/i);
    expect(m.html).toContain("wa.me/5215536490320");
  });
  it("REQ-11367: en inglés", () => {
    const m = buildConfirmingCustomerEmail({ ref: "SOL-1", title: "Big Bus NY", firstName: "Ana", logoUrl: "https://x/logo.png", lang: "en" });
    expect(m.subject).toBe("Travel Puzzle / We are confirming your ticket · SOL-1");
  });
});
