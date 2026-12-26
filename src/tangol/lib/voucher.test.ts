import { describe, it, expect } from "vitest";
import { fechaLarga, voucherDesdeReserva, voucherTangol, type VoucherTangolInput } from "./voucher";
import type { MakeBookingInput, MakeBookingResult } from "./booking";

const base: VoucherTangolInput = {
  lang: "es", ref: "SOL-20261212-A1B2", firstName: "Ana", tourTitle: "City tour por Buenos Aires", optionName: "Regular (español)",
  date: "2027-01-15", time: "09:00", adults: 2, children: 1, infants: 0,
  travellers: [{ firstName: "Ana", lastName: "Prueba" }, { firstName: "Luis", lastName: "Prueba" }, { firstName: "Mía", lastName: "Prueba" }],
  bookingConfirmation: "TG-123456", pickUpLocation: "Hotel Madero, Rosario Vera Peñaloza 360", pickUpTime: "08:45",
  centavos: 180050, hoursCancelation: 48, logoUrl: "https://tp.test/logo.png", siteUrl: "https://travelpuzzle.com.mx", whatsapp: "+52 55 1234 5678",
};

describe("REQ-11325: voucher de Tangol al cliente (lógica pura)", () => {
  it("REQ-11325: fecha larga determinista en español e inglés (sin Intl)", () => {
    expect(fechaLarga("2027-01-15", "es")).toBe("viernes 15 de enero de 2027");
    expect(fechaLarga("2027-01-15", "en")).toBe("Friday, January 15, 2027");
    expect(fechaLarga("mala", "es")).toBe("mala");
  });

  it("REQ-11325: el correo lleva tour, fecha y hora, opción, personas, confirmación de Tangol, recogida, monto en MXN, política y folio", () => {
    const v = voucherTangol(base);
    expect(v.subject).toBe("Travel Puzzle / Tu reserva está confirmada · SOL-20261212-A1B2");
    for (const s of ["City tour por Buenos Aires", "viernes 15 de enero de 2027", "09:00", "Regular (español)", "2 adultos, 1 niño", "TG-123456",
      "Hotel Madero, Rosario Vera Peñaloza 360", "08:45", "MXN $1,800.50", "48 horas antes", "SOL-20261212-A1B2", "Ana Prueba", "Tangol Tours"]) {
      expect(v.text, s).toContain(s);
      expect(v.html, s).toContain(s.replace(/'/g, "&#39;"));
    }
    expect(v.html).toContain("https://wa.me/525512345678");
    expect(v.html).toContain('lang="es"');
  });

  it("REQ-11325: en inglés cuando la solicitud es en inglés", () => {
    const v = voucherTangol({ ...base, lang: "en", travellers: [] });
    expect(v.subject).toBe("Travel Puzzle / Your booking is confirmed · SOL-20261212-A1B2");
    expect(v.text).toContain("Friday, January 15, 2027");
    expect(v.text).toContain("2 adults, 1 child");
    expect(v.text).toContain("48 hours before");
    expect(v.html).toContain('lang="en"');
  });

  it("REQ-11325: sin horas de cancelación no se inventa el plazo; sin recogida ni hora no salen esas filas", () => {
    const v = voucherTangol({ ...base, hoursCancelation: null, pickUpLocation: null, pickUpTime: null, time: null, optionName: null });
    expect(v.text).not.toMatch(/horas antes/);
    expect(v.text).toContain("escríbenos por WhatsApp");
    expect(v.text).not.toMatch(/Recogida|Hora de salida|Opción/);
  });

  it("REQ-11339: con los datos de la agencia, el voucher lleva la constancia de contratación: contrato de adhesión Profeco (enlace), términos y aviso de privacidad; y no promete otra confirmación", () => {
    const v = voucherTangol({ ...base, empresa: "Travel Puzzle México S.A. de C.V." });
    expect(v.text).toContain("Constancia de contratación");
    expect(v.text).toContain("Agencia: Travel Puzzle México S.A. de C.V.");
    expect(v.text).toMatch(/Contrato de adhesión registrado ante Profeco No\. .+https:\/\/travelpuzzle\.com\.mx\/contrato-de-adhesion/);
    expect(v.text).toContain("https://travelpuzzle.com.mx/terminos");
    expect(v.text).toContain("https://travelpuzzle.com.mx/privacidad");
    expect(v.text).not.toContain("te la enviamos en cuanto la emita");
    expect(v.html).toContain("/contrato-de-adhesion");
    const sin = voucherTangol(base);
    expect(sin.text).not.toContain("Constancia de contratación");
    expect(voucherDesdeReserva({ request: { ref: "SOL-1", tripTitle: "T", optionName: null, date: "2027-01-15", time: "", hotel: "", language: "es", firstName: "Ana", adults: 1, children: 0, infants: 0 }, input: { idempotencyKey: "k", bookingReference: "SOL-1", languageCode: "ESP", currency: "USD", contactEmail: "a@b.c", travellers: [], tour: { tourId: 1, optionCode: "1", date: "2027-01-15", currency: 1 } }, made: null, bookingConfirmation: "OX1", centavos: 100, tarifa: null, marca: { logoUrl: "l", siteUrl: "s", empresa: "Agencia X" } }).empresa).toBe("Agencia X");
  });

  it("REQ-11325 / REQ-1543: nunca neto, comisión ni ResellerId", () => {
    const v = voucherTangol(base);
    expect(`${v.subject} ${v.text} ${v.html}`).not.toMatch(/neto|comisi|reseller|utilidad/i);
  });

  it("REQ-11325: voucherDesdeReserva arma los datos con la solicitud, lo enviado a Tangol, su respuesta y la tarifa", () => {
    const input: MakeBookingInput = {
      idempotencyKey: "k", bookingReference: "SOL-1", languageCode: "ENG", currency: "USD", contactEmail: "ana@example.com",
      travellers: [{ ageBand: "ADU", firstName: "Ana", lastName: "Prueba" }, { ageBand: "INF", firstName: "Leo", lastName: "Prueba" }],
      tour: { tourId: 1, optionCode: "68", optionName: "Regular", date: "2027-01-15", currency: 1 },
    };
    const made: MakeBookingResult = {
      outcome: "confirmed", bookingReference: "SOL-1", bookingConfirmation: "TG-1", currency: "USD", totalRackAmount: 50, modoTest: false, error: null,
      tours: [{ tourId: 1, optionCode: "68", tourName: "City Tour", optionName: "Regular", rackRate: 50, rackAmount: 50, pickUpLocation: "Hotel X", pickUpTime: "08:30", tourDate: "2027-01-15" }],
    };
    const d = voucherDesdeReserva({
      request: { ref: "SOL-1", tripTitle: "City tour", optionName: null, date: "2027-01-15", time: "", hotel: "Hotel Madero", language: "en", firstName: "Ana", adults: 1, children: 0, infants: 1 },
      input, made, bookingConfirmation: "TG-1", centavos: 99900, tarifa: { startTime: "09:00", hoursCancelation: 24 },
      marca: { logoUrl: "l", siteUrl: "s", whatsapp: undefined },
    });
    expect(d).toMatchObject({ lang: "en", ref: "SOL-1", tourTitle: "City tour", optionName: "Regular", date: "2027-01-15", time: "09:00", adults: 1, infants: 1,
      bookingConfirmation: "TG-1", pickUpLocation: "Hotel X", pickUpTime: "08:30", centavos: 99900, hoursCancelation: 24 });
    expect(d.travellers).toEqual([{ firstName: "Ana", lastName: "Prueba" }, { firstName: "Leo", lastName: "Prueba" }]);
    // Sin respuesta de Tangol ni tarifa: hotel de la solicitud y hora de la solicitud; idioma distinto de en → es.
    const e = voucherDesdeReserva({
      request: { ref: "SOL-1", tripTitle: "City tour", optionName: "Opción B", date: "2027-01-15", time: "10:30", hotel: "Hotel Madero", language: "pt", firstName: "Ana", adults: 1, children: 0, infants: 0 },
      input, made: null, bookingConfirmation: "TG-1", centavos: 1, tarifa: null, marca: { logoUrl: "l", siteUrl: "s" },
    });
    expect(e).toMatchObject({ lang: "pt" /* REQ-11538: el idioma de la compra */, optionName: "Opción B", time: "10:30", pickUpLocation: "Hotel Madero", pickUpTime: null, hoursCancelation: null });
  });

  it("REQ-11835: un tour no reembolsable lo dice en el voucher, no «depende del tour»", () => {
    const v = voucherTangol({ ...base, hoursCancelation: null, politica: "Sin reembolso." });
    expect(v.text).toContain("Sin reembolso.");
    expect(v.text).not.toContain("El plazo para cancelar depende del tour");
  });
});
