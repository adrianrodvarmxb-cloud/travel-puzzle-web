import { describe, expect, it } from "vitest";
import { buildCancelCustomerEmail, buildConfirmingCustomerEmail, buildTicketEmail } from "./ticket-email";
import type { Delivery } from "./booking-flow";

const d = { supplierReference: "BB-1", items: [{ kind: "voucher", qr: "QR1", pdfUrl: null }] } as unknown as Delivery;
const base = { ref: "SOL-2", title: "Big Bus Roma", date: "2027-03-05", pax: "2", firstName: "Lea", logoUrl: "l", whatsapp: "5215512345678", calendario: { google: "https://calendar.google.com/x", outlook: "https://outlook.live.com/x" } };

describe("REQ-11538: boleto de Big Bus en el idioma de la compra", () => {
  it("REQ-11538: el boleto sale en pt, fr, de e it, con la fecha y el calendario en ese idioma (ya no fijo en español)", () => {
    const pt = buildTicketEmail({ ...base, lang: "pt" }, d);
    expect(pt.subject).toBe("Travel Puzzle / Seu ingresso · SOL-2");
    expect(pt.text).toContain("sexta-feira, 5 de março de 2027");
    expect(pt.text).toContain("Adicionar à minha agenda: https://calendar.google.com/x");
    expect(pt.html).toContain('<html lang="pt"');
    expect(pt.text).not.toContain("Agregar a mi calendario");
    expect(buildTicketEmail({ ...base, lang: "fr" }, d).text).toContain("vendredi 5 mars 2027");
    expect(buildTicketEmail({ ...base, lang: "de" }, d).html).toContain("Zu meinem Kalender hinzufügen");
    expect(buildTicketEmail({ ...base, lang: "it" }, d).subject).toBe("Travel Puzzle / Il tuo biglietto · SOL-2");
    expect(buildTicketEmail({ ...base, lang: "es" }, d).text).toContain("Agregar a mi calendario: https://calendar.google.com/x");
  });
  it("REQ-11538: «estamos confirmando» y «cancelación recibida» siguen el idioma de la compra; sin idioma, español", () => {
    expect(buildConfirmingCustomerEmail({ ref: "SOL-2", title: "Big Bus Roma", firstName: "Lea", logoUrl: "l", lang: "de" }).subject).toBe("Travel Puzzle / Wir bestätigen Ihr Ticket · SOL-2");
    expect(buildConfirmingCustomerEmail({ ref: "SOL-2", title: "Big Bus Roma", firstName: "Lea", logoUrl: "l", lang: "en" }).subject).toBe("Travel Puzzle / We are confirming your ticket · SOL-2");
    const it_ = buildCancelCustomerEmail({ ref: "SOL-2", title: "Big Bus Roma", firstName: "Lea", logoUrl: "l", lang: "it" });
    expect(it_.subject).toBe("Travel Puzzle / Cancellazione ricevuta · SOL-2");
    expect(it_.text).toContain("in pesos messicani");
    expect(buildCancelCustomerEmail({ ref: "SOL-2", title: "Big Bus Roma", firstName: "Lea", logoUrl: "l" }).subject).toBe("Travel Puzzle / Cancelación recibida · SOL-2");
  });
});
