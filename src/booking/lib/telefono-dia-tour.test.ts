import { describe, expect, it } from "vitest";
import { bloqueTelefonoHtml, bloqueTelefonoOperador, bloqueTelefonoTexto, telefonoOperadorDe, telefonoValido } from "./telefono-dia-tour";
import { operatorRows } from "./destination-assistance";
import { voucherTangol, type VoucherTangolInput } from "@/tangol/lib/voucher";
import { buildTicketEmail } from "@/octo/lib/ticket-email";
import { armarVoucher, type DatosVoucher } from "@/reservas-proveedor/lib/voucher";
import { correoRespaldo, type DatosAviso } from "@/reservas-proveedor/lib/aviso-cliente";
import { CONFIG_RESERVA_INICIAL, emergenciaDe } from "@/reservas-proveedor/lib/config-inicial";

const TITULO = "Teléfono del operador (solo el día del tour)";
const MILA = "Para cualquier otra cosa (cambios, cancelaciones o dudas), escríbenos al WhatsApp de Travel Puzzle; ahí te atiende Mila.";

const tangol: VoucherTangolInput = {
  lang: "es", ref: "SOL-20261213-T001", firstName: "Ana", tourTitle: "City tour por Buenos Aires", optionName: "Regular", date: "2027-01-15", time: "09:00",
  adults: 2, children: 0, infants: 0, bookingConfirmation: "OX2600", pickUpLocation: null, pickUpTime: null, centavos: 180050, hoursCancelation: 48,
  logoUrl: "https://tp.test/logo.png", siteUrl: "https://travelpuzzle.com.mx", whatsapp: "+52 55 1234 5678",
};
const bigbus = { ref: "SOL-20261213-B001", title: "Bus turístico en Nueva York", date: "2027-01-15", pax: "2 Adult", firstName: "Ana", logoUrl: "https://tp.test/logo.png" };
const entrega = { supplierReference: "BB-1", items: [{ kind: "voucher" as const, qr: "QR1", pdfUrl: null }] };
const bajo = (telefono: string | null): DatosVoucher => ({
  folio: "SOL-20261213-J001", numeroOperador: "JX-77", operador: "Jordan Experience", viaje: "Petra y Wadi Rum", fecha: "15 de marzo de 2027", hora: "08:00",
  punto: null, titular: "Ana López", adultos: 2, menores: 0, infantes: 0, incluye: [], noIncluye: [], politica: [],
  emergencia: telefono ? { telefono, fuente: "Expediente" } : null, siteUrl: "https://travelpuzzle.com.mx",
});

describe("REQ-11413: teléfono del operador en el voucher, solo para el día del tour", () => {
  it("REQ-11413: bloque con el número, enlace tel: y el aviso de que todo lo demás va por Mila (es/en)", () => {
    const b = bloqueTelefonoOperador("+54 9 11 4991-4035", "es")!;
    expect(b).toEqual({ titulo: TITULO, telefono: "+54 9 11 4991-4035", tel: "tel:+5491149914035", aviso: expect.stringContaining(MILA) });
    expect(bloqueTelefonoTexto(b)[0]).toBe(`${TITULO}: +54 9 11 4991-4035`);
    expect(bloqueTelefonoHtml(b)).toContain('href="tel:+5491149914035"');
    const en = bloqueTelefonoOperador("+962 798 985 070", "en")!;
    expect(en.titulo).toBe("Operator phone (tour day only)");
    expect(en.aviso).toContain("message Travel Puzzle on WhatsApp; Mila will help you there.");
  });
  it("REQ-11413: sin teléfono verificado (vacío, nulo o algo que no es teléfono internacional) no se pinta nada", () => {
    for (const x of [null, undefined, "", "  ", "pendiente", "4991-4035", "+12", "+54 9 11 4991-4035 ext. 3", "ops@tangol.com"]) {
      expect(bloqueTelefonoOperador(x, "es"), String(x)).toBeNull();
      expect(telefonoValido(x)).toBeNull();
    }
    expect(bloqueTelefonoHtml(null)).toBe("");
    expect(bloqueTelefonoTexto(null)).toEqual([]);
  });
  it("REQ-11413: el voucher de Tangol lleva el bloque y ya no da el WhatsApp del operador (solo «Opera en destino»)", () => {
    const v = voucherTangol(tangol);
    expect(v.text).toContain(`${TITULO}: +54 9 11 4991-4035`);
    expect(v.text).toContain(MILA);
    expect(v.text).toContain("Opera en destino: Tangol Tours");
    expect(v.text).not.toContain("6235-9999");
    expect(v.html).toContain("data-telefono-operador");
    expect(v.html).toContain('href="tel:+5491149914035"');
    expect(voucherTangol({ ...tangol, lang: "en" }).text).toContain("Operator phone (tour day only): +54 9 11 4991-4035");
  });
  it("REQ-11413: el boleto de Big Bus no pinta bloque sin teléfono verificado, y lo pinta si se le da uno", () => {
    const sin = buildTicketEmail(bigbus, entrega);
    expect(sin.text).not.toContain(TITULO);
    expect(sin.html).not.toContain("data-telefono-operador");
    const con = buildTicketEmail({ ...bigbus, telefonoOperador: "+1 212 685 8687" }, entrega);
    expect(con.text).toContain(`${TITULO}: +1 212 685 8687`);
    expect(con.html).toContain("data-telefono-operador");
    expect(buildTicketEmail({ ...bigbus, lang: "en", telefonoOperador: "+1 212 685 8687" }, entrega).text).toContain("Operator phone (tour day only): +1 212 685 8687");
  });
  it("REQ-11413: el comprobante bajo solicitud lleva el bloque solo si el operador tiene teléfono; si no, no se muestra", () => {
    const con = armarVoucher(bajo("+962 798 985 070"), "es");
    expect(con.text).toContain(`${TITULO}: +962 798 985 070`);
    expect(con.text.join("\n")).toContain(MILA);
    expect(con.html).toContain("data-telefono-operador");
    const sin = armarVoucher(bajo(null), "es");
    expect(sin.text.join("\n")).not.toContain(TITULO);
    expect(sin.html).not.toContain("data-telefono-operador");
  });
  it("REQ-11413: el correo «¡Confirmado!» (aviso-cliente) lleva el bloque dentro del comprobante", () => {
    const a: DatosAviso = { folio: "SOL-20261213-J001", estado: "confirmada", telefono: "+525500000000", idioma: "es", nombre: "Ana", email: "ana@example.com",
      viaje: "Petra y Wadi Rum", fecha: "2027-03-15", hora: "08:00", personas: 2, confirmacion: "JX-77", voucher: bajo("+962 798 985 070") };
    const m = correoRespaldo(a, "https://tp.test/logo.png");
    expect(m).not.toBeNull();
    expect(m!.text).toContain(`${TITULO}: +962 798 985 070`);
  });
});

describe("REQ-11414: fuente del teléfono del operador (convenio o expediente, nunca inventado)", () => {
  it("REQ-11414: Tangol sale de la cláusula 1.3 (emergencias); Big Bus no tiene número verificable", () => {
    expect(telefonoOperadorDe("tangol")).toBe("+54 9 11 4991-4035");
    for (const id of ["bigbus", "bigbus-octo", "big-bus-tours", "freetour", null]) expect(telefonoOperadorDe(id), String(id)).toBeNull();
    expect(operatorRows("tangol", "es")).toEqual([["Opera en destino", "Tangol Tours"]]);
    expect(operatorRows("bigbus", "es")).toEqual([]);
  });
  it("REQ-11414: bajo solicitud, solo Jordan Experience tiene teléfono de emergencia; los otros cinco quedan vacíos", () => {
    const con = CONFIG_RESERVA_INICIAL.filter((c) => c.canalReserva === "correo" && emergenciaDe(c.proveedorId)).map((c) => c.proveedorId);
    expect(con).toEqual(["jordan-experience"]);
    for (const id of ["fantastica-china", "exotic-escapes", "destino-colombia", "inca-world-peru", "turismo-asiatico"]) expect(emergenciaDe(id), id).toBeNull();
    expect(telefonoValido(emergenciaDe("jordan-experience")!.telefono)).toBe("+962 798 985 070");
  });
});
