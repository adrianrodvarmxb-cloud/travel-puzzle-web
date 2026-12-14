import { describe, it, expect } from "vitest";
import { buildTicketEmail } from "./ticket-email";

const d = { supplierReference: "BB-1", items: [{ kind: "voucher" as const, qr: "QR1", pdfUrl: null }] } as unknown as Parameters<typeof buildTicketEmail>[1];
describe("REQ-11358: boleto de Big Bus con «Agregar a mi calendario»", () => {
  it("REQ-11358: con enlaces, pinta Google y Outlook y lo dice en el texto; sin enlaces, igual que antes", () => {
    const i = { ref: "SOL-1", title: "Big Bus Nueva York", date: "2026-12-20", pax: "2 adultos", firstName: "Ana", logoUrl: "https://tp.test/l.png" };
    const m = buildTicketEmail({ ...i, calendario: { google: "https://calendar.google.com/x", outlook: "https://outlook.live.com/x" } }, d);
    expect(m.html).toContain("Google Calendar +");
    expect(m.text).toContain("Agregar a mi calendario: https://calendar.google.com/x");
    expect(buildTicketEmail(i, d).html).not.toContain("Google Calendar +");
  });
});
