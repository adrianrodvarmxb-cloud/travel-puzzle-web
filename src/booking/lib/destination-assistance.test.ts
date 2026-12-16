import { describe, expect, it } from "vitest";
import { assistanceFor, assistanceLinks, assistanceRows, DESTINATION_ASSISTANCE } from "./destination-assistance";
import { buildBookingConfirmationEmail, type BookingEmailData } from "@/notifications/lib/booking-email";

const base: BookingEmailData = {
  lang: "es", refNumber: "TP-1", firstName: "Ana", tourTitle: "Minitrekking", provider: "Tangol Tours", eventDate: "2027-01-10 08:00:00",
  duration: "8 h", tourLanguage: "es", adults: 2, children: 0, meetingPoint: null, manageUrl: "https://travelpuzzle.com.mx/reserva/x",
  logoUrl: "https://travelpuzzle.com.mx/l.png", mapsUrl: null,
};

describe("REQ-10798: operador y asistencia en destino (cláusula 1.3 de Tangol)", () => {
  it("REQ-10798: Tangol trae operador, emergencias 24 h y WhatsApp", () => {
    const a = assistanceFor("tangol")!;
    expect(a.operator).toBe("Tangol Tours");
    expect(a.emergencyPhone).toBe("+54 9 11 4991-4035");
    expect(a.whatsapp).toBe("+54 9 11 6235-9999");
    expect(assistanceLinks(a)).toEqual({ tel: "tel:+5491149914035", whatsapp: "https://wa.me/5491162359999" });
  });
  it("REQ-10798: proveedor sin datos (o sin id) no pinta nada", () => {
    expect(assistanceFor("freetour")).toBeNull();
    expect(assistanceFor(null)).toBeNull();
    expect(assistanceRows("exotic-escapes", "es")).toEqual([]);
  });
  it("REQ-10798: filas en español e inglés", () => {
    expect(assistanceRows("tangol", "es")).toEqual([["Opera en destino", "Tangol Tours"], ["Asistencia en destino (emergencias 24 h)", "+54 9 11 4991-4035 · WhatsApp +54 9 11 6235-9999"]]);
    expect(assistanceRows(" Tangol ", "en")[0]).toEqual(["Operated on site by", "Tangol Tours"]);
  });
  it("REQ-10798: solo datos para el pasajero (sin correos internos, netos ni cuentas)", () => {
    const all = JSON.stringify(DESTINATION_ASSISTANCE);
    expect(all).not.toMatch(/@|neto|net\b|comisi|cuenta|CLABE|IBAN/i);
  });
  it("REQ-10798: la confirmación lleva las filas cuando se le pasan, en html y texto", () => {
    const { html, text } = buildBookingConfirmationEmail({ ...base, destinationAssistance: assistanceRows("tangol", "es") });
    expect(text).toContain("Opera en destino: Tangol Tours");
    expect(text).toContain("Asistencia en destino (emergencias 24 h): +54 9 11 4991-4035 · WhatsApp +54 9 11 6235-9999");
    expect(html).toContain("Asistencia en destino (emergencias 24 h)");
  });
  it("REQ-10798: sin filas, la confirmación de hoy (FREETOUR) no cambia", () => {
    const a = buildBookingConfirmationEmail(base);
    const b = buildBookingConfirmationEmail({ ...base, destinationAssistance: [] });
    expect(b).toEqual(a);
    expect(a.text).not.toContain("Asistencia en destino");
  });
  it("REQ-10798: una fila con valor vacío no se pinta", () => {
    const { text } = buildBookingConfirmationEmail({ ...base, destinationAssistance: [["Opera en destino", "  "], ["Asistencia", "+1 555"]] });
    expect(text).not.toMatch(/Opera en destino:/);
    expect(text).toContain("Asistencia: +1 555");
  });
});

describe("REQ-10798: voucher de pases", () => {
  it("REQ-10798: el voucher de Tangol lleva operador y asistencia; el de otro proveedor no cambia", async () => {
    const { normalizarEntrega, textoPases, htmlPases } = await import("./pases");
    const serv = [{ servicio: "Minitrekking", referenciaProveedor: "T-9", codigos: [{ valor: "ABC" }] }];
    const tangol = normalizarEntrega("tangol", serv);
    expect(textoPases(tangol)).toContain("Servicio operado en destino por: Tangol Tours"); // REQ-11133
    expect(htmlPases(tangol)).toContain("El día del tour (si no encuentras el punto de encuentro o vas tarde)"); // REQ-11191
    expect(htmlPases(tangol)).toContain("+54 9 11 4991-4035");
    const otro = normalizarEntrega("bigbus", serv);
    expect(textoPases(otro).join("\n")).not.toContain("Servicio operado en destino por"); // REQ-11133
    expect(htmlPases(otro)).not.toContain("El día del tour"); // REQ-11191
  });
});
