/**
 * REQ-11191 · REQ-11133: recorre TODOS los generadores de voucher, confirmación y recordatorio al cliente (de cualquier
 * proveedor) y comprueba que traen los dos bloques de contacto con su uso, en orden, y el literal del operador.
 * REQ-10622: la fila de emergencias 24 h por Mila y «si el operador no responde, escríbele a Mila». REQ-10794: el operador en el comprobante.
 */
import { describe, expect, it } from "vitest";
import { voucherTangol, type VoucherTangolInput } from "@/tangol/lib/voucher";
import { buildTicketEmail } from "@/octo/lib/ticket-email";
import { armarVoucher, type DatosVoucher } from "@/reservas-proveedor/lib/voucher";
import { buildBookingConfirmationEmail, type BookingEmailData } from "@/notifications/lib/booking-email";
import { correoRecordatorio, type RecordatorioInput } from "@/acompanamiento/lib/correo-recordatorio";
import { correoRecordatorioViaje } from "@/reservas-proveedor/lib/recordatorio-viaje";
import { htmlPases, normalizarEntrega, textoPases } from "@/booking/lib/pases";
import { accountVoucher } from "@/accounts/lib/voucher-view";
import { TITULOS_CONTACTOS, CORREO_TRAVEL_PUZZLE } from "./contactos-voucher";
import { esc } from "@/notifications/lib/email-layout";

type L = "es" | "en";
const R = (l: L) => TITULOS_CONTACTOS[l].reserva;
const D = (l: L) => TITULOS_CONTACTOS[l]["dia-del-tour"];
const OP = { es: "Servicio operado en destino por: ", en: "Service operated locally by: " };

const tangol = (lang: L): VoucherTangolInput => ({
  lang, ref: "SOL-1", firstName: "Ana", tourTitle: "Minitrekking", optionName: null, date: "2027-01-10", time: "08:00", adults: 2, children: 0, infants: 0,
  bookingConfirmation: "TG-9", pickUpLocation: "Hotel Llao Llao", pickUpTime: null, centavos: 100000, hoursCancelation: 48,
  logoUrl: "https://travelpuzzle.com.mx/l.png", siteUrl: "https://travelpuzzle.com.mx", whatsapp: "5215536490320",
});
const freetour = (lang: L): BookingEmailData => ({
  lang, refNumber: "FT-1", firstName: "Ana", tourTitle: "Free tour Centro", provider: "Guías de Lima", eventDate: "2027-01-10 08:00:00",
  duration: "2 h", tourLanguage: "es", adults: 2, children: 0, meetingPoint: "Plaza de Armas", manageUrl: "https://travelpuzzle.com.mx/reserva/x",
  logoUrl: "https://travelpuzzle.com.mx/l.png", mapsUrl: null, contact: { whatsapp: "5215536490320" },
});
const solicitud = (emergencia: DatosVoucher["emergencia"], operador: string | null): DatosVoucher => ({
  folio: "TP-7", numeroOperador: "JX-1", operador, viaje: "Petra 3 días", fecha: "10 ene 2027", hora: "09:00", punto: "Hotel Mövenpick",
  titular: "Ana Pérez", adultos: 2, menores: 0, infantes: 0, incluye: [], noIncluye: [], politica: [], emergencia, siteUrl: "https://travelpuzzle.com.mx",
});
const recordatorio = (lang: L, proveedor: string, operador: string | null): RecordatorioInput => ({
  lang, variante: "reminder48", ref: "SOL-1", firstName: "Ana", tourTitle: "Minitrekking", optionName: null, fecha: "2027-01-10", hora: "08:00",
  proveedor, operador, confirmacion: "TG-9", puntoEncuentro: "Muelle", mapsUrl: null, recogida: null, duracion: null, queLlevar: [], horasCancelacion: 48,
  logoUrl: "https://travelpuzzle.com.mx/l.png", whatsapp: "5215536490320",
});
const delivery = { supplierReference: "BB-1", items: [{ kind: "voucher" as const, qr: "QR1", pdfUrl: null }] };
const jordan = { telefono: "+962 798 985 070", fuente: "expediente" };

/** Generadores con teléfono del operador (los dos bloques) y sin él (solo Travel Puzzle). */
const CON_TELEFONO: [string, L, () => { text: string; html: string }][] = [];
const SIN_TELEFONO: [string, L, () => { text: string; html: string }][] = [];
for (const l of ["es", "en"] as L[]) {
  CON_TELEFONO.push(
    [`Tangol voucher (${l})`, l, () => voucherTangol(tangol(l))],
    [`reservas-proveedor voucher, Jordan (${l})`, l, () => armarVoucher(solicitud(jordan, "Jordan Experience"), l) as unknown as { text: string; html: string }],
    [`confirmación con proveedor Tangol (${l})`, l, () => buildBookingConfirmationEmail({ ...freetour(l), provider: "Tangol Tours", providerId: "tangol" })],
    [`recordatorio Tangol (${l})`, l, () => correoRecordatorio(recordatorio(l, "tangol", null))],
    [`recordatorio de viaje, Jordan (${l})`, l, () => correoRecordatorioViaje({ idioma: l, email: "a@b.co", nombre: "Ana", folio: "TP-7", viaje: "Petra", fecha: "10 ene", punto: "Hotel", dias: 7, datos: [], emergencia: jordan }, "https://x/l.png")!],
  );
  SIN_TELEFONO.push(
    [`Big Bus / OCTO boleto (${l})`, l, () => buildTicketEmail({ ref: "TP-2", title: "Big Bus Londres", date: "2027-01-10", pax: "2 adultos", firstName: "Ana", logoUrl: "https://x/l.png", lang: l, whatsapp: "5215536490320" }, delivery)],
    [`FREETOUR confirmación (${l})`, l, () => buildBookingConfirmationEmail(freetour(l))],
    [`reservas-proveedor voucher sin teléfono (${l})`, l, () => armarVoucher(solicitud(null, "Exotic Escapes"), l) as unknown as { text: string; html: string }],
    [`recordatorio Big Bus (${l})`, l, () => correoRecordatorio(recordatorio(l, "bigbus-octo", "Big Bus Tours"))],
  );
}
const txt = (x: { text: string | string[] }) => (Array.isArray(x.text) ? x.text.join("\n") : x.text);

describe("REQ-11191: dos bloques de contacto en todos los vouchers y correos al cliente", () => {
  it.each(CON_TELEFONO)("REQ-11191: %s trae Travel Puzzle primero y el operador el día del tour después", (_n, l, gen) => {
    const r = gen();
    const t = txt(r);
    expect(t).toContain(R(l));
    expect(t).toContain(D(l));
    expect(t.indexOf(R(l))).toBeLessThan(t.indexOf(D(l)));
    expect(t).toContain(CORREO_TRAVEL_PUZZLE);
    expect(t).toContain("+52 1 55 3649 0320");
    expect(r.html.indexOf('data-contactos="reserva"')).toBeGreaterThan(-1);
    expect(r.html.indexOf('data-contactos="reserva"')).toBeLessThan(r.html.indexOf('data-contactos="dia-del-tour"'));
    // el teléfono del operador va dentro del bloque del día del tour, no en la tabla suelta
    const dia = t.slice(t.indexOf(D(l)));
    expect(dia).toMatch(/\+54 9 11 4991-4035|\+962 798 985 070/);
    expect(t.slice(0, t.indexOf(D(l)))).not.toMatch(/\+54 9 11 4991-4035|\+962 798 985 070/);
  });

  it.each(SIN_TELEFONO)("REQ-11191: %s trae el bloque de Travel Puzzle y omite el del día del tour", (_n, l, gen) => {
    const r = gen();
    const t = txt(r);
    expect(t).toContain(R(l));
    expect(t).toContain(CORREO_TRAVEL_PUZZLE);
    expect(t).not.toContain(D(l));
    expect(r.html).not.toContain('data-contactos="dia-del-tour"');
  });

  it("REQ-11191: el voucher de Mi cuenta (Tangol) es el mismo del correo, con los dos bloques", () => {
    const v = accountVoucher({
      request: { ref: "SOL-1", tripTitle: "Minitrekking", optionName: null, date: "2027-01-10", time: "08:00", hotel: "Hotel X", language: "es", firstName: "Ana", adults: 2, children: 0, infants: 0 },
      booking: { provider: "tangol", status: "CONFIRMED", supplierReference: "TG-9" } as never, centavos: 100000,
      marca: { logoUrl: "https://x/l.png", siteUrl: "https://travelpuzzle.com.mx" },
    })!;
    expect(v.html.indexOf('data-contactos="reserva"')).toBeLessThan(v.html.indexOf('data-contactos="dia-del-tour"'));
  });

  it("REQ-11191: los pases de cualquier proveedor ponen el teléfono del operador en el bloque del día del tour", () => {
    const e = normalizarEntrega("tangol", [{ servicio: "Minitrekking", referenciaProveedor: "TG-9", codigos: [{ valor: "ABC" }] }]);
    expect(textoPases(e).join("\n")).toContain(D("es"));
    expect(htmlPases(e)).toContain('data-contactos="dia-del-tour"');
    expect(textoPases(e).join("\n")).not.toContain("Opera en destino");
  });
});

describe("REQ-11133: el operador se nombra con el literal del dictamen en voucher y correos", () => {
  it.each([
    ["Tangol voucher", "es" as L, () => txt(voucherTangol(tangol("es"))), "Tangol Tours"],
    ["Tangol voucher", "en" as L, () => txt(voucherTangol(tangol("en"))), "Tangol Tours"],
    ["reservas-proveedor", "es" as L, () => txt(armarVoucher(solicitud(jordan, "Jordan Experience"), "es")), "Jordan Experience"],
    ["reservas-proveedor", "en" as L, () => txt(armarVoucher(solicitud(jordan, "Jordan Experience"), "en")), "Jordan Experience"],
    ["confirmación FREETOUR", "es" as L, () => txt(buildBookingConfirmationEmail(freetour("es"))), "Guías de Lima"],
    ["confirmación FREETOUR", "en" as L, () => txt(buildBookingConfirmationEmail(freetour("en"))), "Guías de Lima"],
    ["recordatorio", "es" as L, () => txt(correoRecordatorio(recordatorio("es", "bigbus-octo", "Big Bus Tours"))), "Big Bus Tours"],
    ["recordatorio", "en" as L, () => txt(correoRecordatorio(recordatorio("en", "tangol", null))), "Tangol Tours"],
    ["pases", "es" as L, () => textoPases(normalizarEntrega("tangol", [{ servicio: "X", referenciaProveedor: "R" }])).join("\n"), "Tangol Tours"],
  ])("REQ-11133: %s (%s) dice «Servicio operado en destino por: X»", (_n, l, gen, op) => {
    const t = gen();
    expect(t).toContain(`${OP[l]}${op}`);
    expect(t).not.toMatch(/Opera en destino:|Operated on site by:|Organiza:|Organized by:|Quién opera:/);
  });
});

/** REQ-10622: emergencias durante el viaje por Mila (WhatsApp Business), compatible con los referentes (REQ-11191). */
const EMERG = {
  es: "Emergencias durante el viaje (24 h): escríbele a Mila por este WhatsApp; ella contacta al operador",
  en: "Emergencies during your trip (24 h): message Mila on this WhatsApp; she contacts the operator",
};
const SIN_RESPUESTA = { es: "Si el operador no responde, escríbele a Mila.", en: "If the operator doesn't answer, message Mila." };

describe("REQ-10622: emergencias durante el viaje por medio de Mila en todos los vouchers y correos al cliente", () => {
  it.each([...CON_TELEFONO, ...SIN_TELEFONO])("REQ-10622: %s trae la fila de emergencias 24 h en «Para tu reserva»", (_n, l, gen) => {
    const r = gen();
    const t = txt(r);
    expect(t).toContain(EMERG[l]);
    expect(t.indexOf(EMERG[l])).toBeGreaterThan(t.indexOf(R(l)));
    const reserva = r.html.slice(r.html.indexOf('data-contactos="reserva"'));
    expect(reserva).toContain(EMERG[l].split(":")[0]);
  });

  it.each(CON_TELEFONO)("REQ-10622: %s pone «si el operador no responde, escríbele a Mila» debajo del teléfono del operador", (_n, l, gen) => {
    const r = gen();
    const t = txt(r);
    const dia = t.slice(t.indexOf(D(l)));
    expect(dia).toContain(SIN_RESPUESTA[l]);
    expect(dia.indexOf(SIN_RESPUESTA[l])).toBeGreaterThan(dia.search(/\+54 9 11 4991-4035|\+962 798 985 070/));
    expect(r.html.slice(r.html.indexOf('data-contactos="dia-del-tour"'))).toContain(esc(SIN_RESPUESTA[l]));
  });

  it.each(SIN_TELEFONO)("REQ-10622: %s sin teléfono del operador no dice «si el operador no responde»", (_n, l, gen) => {
    expect(txt(gen())).not.toContain(SIN_RESPUESTA[l]);
  });

  it("REQ-10622: los pases de cualquier proveedor también lo dicen en el bloque del día del tour", () => {
    const e = normalizarEntrega("tangol", [{ servicio: "Minitrekking", referenciaProveedor: "TG-9", codigos: [{ valor: "ABC" }] }]);
    expect(textoPases(e).join("\n")).toContain(SIN_RESPUESTA.es);
  });
});

/** REQ-10794 (dictamen, punto 10): el operador SIEMPRE en el comprobante: voucher y correo de confirmación. */
describe("REQ-10794: «Servicio operado en destino por: X» en el comprobante de todos los proveedores", () => {
  it("REQ-10794: el boleto de Big Bus (OCTO) nombra al operador cuando se le pasa", () => {
    const r = buildTicketEmail({ ref: "TP-2", title: "Big Bus Londres", date: "2027-01-10", pax: "2 adultos", firstName: "Ana", logoUrl: "https://x/l.png", lang: "es", operador: "Big Bus Tours" }, delivery);
    expect(txt(r)).toContain(`${OP.es}Big Bus Tours`);
    const en = buildTicketEmail({ ref: "TP-2", title: "Big Bus London", date: "2027-01-10", pax: "2 adults", firstName: "Ana", logoUrl: "https://x/l.png", lang: "en", operador: "Big Bus Tours" }, delivery);
    expect(txt(en)).toContain(`${OP.en}Big Bus Tours`);
  });

  it("REQ-10794: el voucher de reservas-proveedor y la confirmación (FREETOUR y otros) nombran al operador", () => {
    expect(txt(armarVoucher(solicitud(null, "Exotic Escapes"), "es"))).toContain(`${OP.es}Exotic Escapes`);
    expect(txt(buildBookingConfirmationEmail({ ...freetour("en"), provider: "Tangol Tours", providerId: "tangol" }))).toContain(`${OP.en}Tangol Tours`);
  });
});

/**
 * REQ-10789 (dictamen, punto 5): dada una reserva confirmada, la confirmación nombra SIEMPRE al operador en destino, y
 * /terminos trae §C sin «cuando el prestador lo permite». Recorre los comprobantes de confirmación reales de cada canal.
 */
describe("REQ-10789: la confirmación nombra al operador en destino y /terminos ya no dice «cuando el prestador lo permite»", () => {
  it("REQ-10789: la confirmación de Tangol, reservas-proveedor, FREETOUR y Big Bus (OCTO) dice «Servicio operado en destino por: X» en es y en", async () => {
    const { AGENCY_NAME } = await import("@/octo/deps");
    for (const l of ["es", "en"] as L[]) {
      const casos: [string, string, string][] = [
        ["Tangol", txt(voucherTangol(tangol(l))), "Tangol Tours"],
        ["reservas-proveedor", txt(armarVoucher(solicitud(jordan, "Jordan Experience"), l)), "Jordan Experience"],
        ["confirmación FREETOUR", txt(buildBookingConfirmationEmail(freetour(l))), "Guías de Lima"],
        // El boleto de Big Bus recibe el operador que arma src/octo/deps.ts (AGENCY_NAME), igual que en producción.
        ["boleto Big Bus", txt(buildTicketEmail({ ref: "TP-2", title: "Big Bus", date: "2027-01-10", pax: "2", firstName: "Ana", logoUrl: "https://x/l.png", lang: l, operador: AGENCY_NAME }, delivery)), AGENCY_NAME],
      ];
      for (const [n, t, op] of casos) {
        expect(op.trim().length, n).toBeGreaterThan(0);
        expect(t, `${n} (${l})`).toContain(`${OP[l]}${op}`);
      }
    }
    // Sin nombre del operador, la confirmación no queda sin la línea: dice quién opera de forma genérica, nunca la omite.
    expect(txt(armarVoucher(solicitud(null, null), "es"))).toContain(`${OP.es}un operador local`);
    expect(txt(buildBookingConfirmationEmail({ ...freetour("es"), provider: "" }))).toContain(OP.es);
  });

  it("REQ-10789: /terminos lleva «Prestadores de servicios» (§C) sin «cuando el prestador lo permite»", async () => {
    const { TERMINOS } = await import("@/legal/lib/terminos");
    expect(TERMINOS).toContain("Prestadores de servicios");
    expect(TERMINOS).not.toContain("cuando el prestador lo permite");
  });
});
