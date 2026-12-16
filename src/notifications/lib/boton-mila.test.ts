/**
 * REQ-11178 REQ-11389 (regla del PO, 16-12-2026: «para el cliente siempre debemos de buscar que le inicie conversacion
 * poniendo los botones en los correos que enviamos invitandolo a iniciar para que no paguemos en caso que no lo haga pues
 * si se va con plantilla»): todo correo AL CLIENTE lleva el botón «Escríbele a Mila por WhatsApp» con el folio en el
 * mensaje prellenado; los avisos internos («Aviso interno») no lo llevan; sin número de WhatsApp no se pinta.
 */
import { describe, expect, it } from "vitest";
import { BOTON_MILA, botonMila, mensajeMila } from "./email-layout";
import { buildBookingConfirmationEmail, type BookingEmailData } from "./booking-email";
import { buildStatusEmail, type StatusEmailData } from "./status-emails";
import { buildReviewRequestEmail } from "./review-email";
import { voucherTangol, type VoucherTangolInput } from "@/tangol/lib/voucher";
import { correoCancelacionTangol } from "@/tangol/lib/cancel-email";
import { buildCancelCustomerEmail, buildConfirmingCustomerEmail, buildOctoTeamEmail, buildTicketEmail } from "@/octo/lib/ticket-email";
import { correoRecordatorio, type RecordatorioInput } from "@/acompanamiento/lib/correo-recordatorio";
import { correoResenaViaje } from "@/acompanamiento/lib/correo-resena";
import { avisoCambioPO, correoCambioCliente } from "@/acompanamiento/lib/vigilancia";
import { correoRespaldo, type DatosAviso } from "@/reservas-proveedor/lib/aviso-cliente";
import { correoRecordatorioViaje } from "@/reservas-proveedor/lib/recordatorio-viaje";
import { buildOfferEmail } from "@/waitlist/lib/offer-email";
import {
  buildHeldCustomerEmail, buildHeldTeamEmail, buildHoldNoticeTeamEmail, buildPaidCustomerEmail, buildPaidTeamEmail,
  buildPaymentLinkEmail, buildReleasedCustomerEmail, buildReleasedTeamEmail, type PayMailInput,
} from "@/payments/lib/email";
import { buildRequestCustomerEmail, buildRequestTeamEmail, type RequestSummary } from "@/trips/lib/request-email";

const WA = "5215536490320";
const LOGO = "https://travelpuzzle.com.mx/brand/logo-tp-oscuro.png";
type Mail = { html: string; text: string | string[] };
const txt = (m: Mail) => (Array.isArray(m.text) ? m.text.join("\n") : m.text);
/** Los mensajes prellenados de Mila que trae el correo (decodificados). */
const prellenados = (html: string) =>
  [...html.matchAll(/https:\/\/wa\.me\/\d+\?text=([^"&\s]+)/g)].map((x) => decodeURIComponent(x[1].replace(/&amp;/g, "&")));

/** Comprueba el botón visible, el destino (wa.me al número del sitio), «Mila» y el folio en el prellenado, y el texto plano. */
function conBoton(m: Mail, folio: string | null, lang: "es" | "en" = "es") {
  expect(m.html).toContain("data-boton-mila");
  expect(m.html).toContain(lang === "en" ? BOTON_MILA.en : BOTON_MILA.es);
  const p = prellenados(m.html);
  expect(p.some((x) => (lang === "en" ? x.startsWith("Hi Mila, ") : x.startsWith("Hola Mila, ")) && (!folio || x.includes(folio)))).toBe(true);
  expect(m.html).toContain(`https://wa.me/${WA}?text=`);
  expect(txt(m)).toMatch(new RegExp(`${lang === "en" ? BOTON_MILA.en : BOTON_MILA.es}|wa\\.me/${WA}`));
  // Sin emojis en el prellenado (regla del PO para mensajes prellenados).
  for (const x of p) expect(x).not.toMatch(/\p{Extended_Pictographic}/u);
}

describe("REQ-11178: helper del botón de Mila", () => {
  it("REQ-11178: mensajeMila lleva el folio y el viaje, corto y sin emojis (es/en)", () => {
    expect(mensajeMila({ lang: "es", folio: "SOL-20261216-AB12", viaje: "Petra 3 días", quiero: "tengo una duda." })).toBe("Hola Mila, tengo la reserva SOL-20261216-AB12 (Petra 3 días) y tengo una duda.");
    expect(mensajeMila({ lang: "en", folio: "TP-7", quiero: "I have a question" })).toBe("Hi Mila, I have booking TP-7 and I have a question.");
    expect(mensajeMila({ lang: "es", folio: "SOL-1", tipo: "solicitud", quiero: "quiero darle seguimiento" })).toBe("Hola Mila, tengo la solicitud SOL-1 y quiero darle seguimiento.");
    expect(mensajeMila({ lang: "es", quiero: "quiero apartar un lugar" })).toBe("Hola Mila, quiero apartar un lugar.");
    expect(mensajeMila({ lang: "es", folio: "SOL-1", viaje: "x".repeat(200), quiero: "tengo una duda" }).length).toBeLessThan(160);
  });
  it("REQ-11389: botonMila pinta el botón verde con el número del sitio; sin número no pinta nada", () => {
    const b = botonMila({ whatsapp: "+52 1 55 3649 0320", lang: "es", folio: "SOL-1", quiero: "tengo una duda" });
    expect(b.url).toBe(`https://wa.me/${WA}?text=${encodeURIComponent("Hola Mila, tengo la reserva SOL-1 y tengo una duda.")}`);
    expect(b.html).toContain("data-boton-mila");
    expect(b.html).toContain("Escríbele a Mila por WhatsApp");
    expect(b.text).toBe(`Escríbele a Mila por WhatsApp: ${b.url}`);
    expect(botonMila({ lang: "en", folio: "SOL-1", quiero: "x" })).toEqual({ url: null, html: "", text: "" });
    expect(botonMila({ whatsapp: "", lang: "es", quiero: "x" }).html).toBe("");
  });
});

// ---------------------------------------------------------------- correos al cliente
const pay: PayMailInput = { ref: "SOL-20261216-PAY1", tripTitle: "City tour Lima", firstName: "Ana", kind: "total", centavos: 150000, logoUrl: LOGO, whatsapp: WA };
const aviso: DatosAviso = {
  estado: "recibida", folio: "SOL-20261216-AV01", telefono: "+52 55 1234 5678", idioma: "es", nombre: "Ana", email: "ana@example.com",
  viaje: "Rajastán 8 días", fecha: "2027-03-10", hora: "09:00", personas: 2, whatsapp: WA,
};
const voucherReserva = {
  folio: "SOL-20261216-AV01", numeroOperador: "EX-4471", operador: "Exotic Escapes", viaje: "Rajastán 8 días", fecha: "10 mar 2027", hora: "09:00", punto: "Hotel",
  titular: "Ana Pérez", adultos: 2, menores: 0, infantes: 0, incluye: [], noIncluye: [], politica: [], emergencia: null, siteUrl: "https://travelpuzzle.com.mx", whatsapp: WA,
};
const freetour: BookingEmailData = {
  lang: "es", refNumber: "FT-2026-1", firstName: "Ana", tourTitle: "Free tour Centro", provider: "Guías de Lima", eventDate: "2027-01-10 08:00:00",
  duration: "2 h", tourLanguage: "es", adults: 2, children: 0, meetingPoint: "Plaza de Armas", manageUrl: "https://travelpuzzle.com.mx/reserva/x",
  logoUrl: LOGO, mapsUrl: null, contact: { whatsapp: WA },
};
const status: StatusEmailData = {
  kind: "rejected", lang: "es", refNumber: "FT-2026-2", firstName: "Ana", tourTitle: "Free Tour Centro", eventDate: "2026-11-02 10:00:00", duration: "2:00",
  tourLanguage: "Spanish", adults: 2, children: 0, manageUrl: "https://travelpuzzle.com.mx/reserva/abc", tourUrl: "https://travelpuzzle.com.mx/tours/xyz",
  logoUrl: LOGO, contact: { whatsapp: WA },
};
const tangol: VoucherTangolInput = {
  lang: "es", ref: "SOL-20261216-TG01", firstName: "Ana", tourTitle: "Minitrekking", optionName: null, date: "2027-01-10", time: "08:00", adults: 2, children: 0, infants: 0,
  bookingConfirmation: "TG-9", pickUpLocation: "Hotel Llao Llao", pickUpTime: null, centavos: 100000, hoursCancelation: 48,
  logoUrl: LOGO, siteUrl: "https://travelpuzzle.com.mx", whatsapp: WA,
};
const recordatorio: RecordatorioInput = {
  lang: "es", variante: "reminder48", ref: "SOL-20261216-RC01", firstName: "Ana", tourTitle: "Minitrekking", optionName: null, fecha: "2027-01-10", hora: "08:00",
  proveedor: "tangol", operador: null, confirmacion: "TG-9", puntoEncuentro: "Muelle", mapsUrl: null, recogida: null, duracion: null, queLlevar: [], horasCancelacion: 48,
  logoUrl: LOGO, whatsapp: WA,
};
const solicitud: RequestSummary = {
  ref: "SOL-20261216-RQ01", tripTitle: "Oaxaca: clase de cocina", tripCode: "TP-MX-E01-007", tripUrl: "https://travelpuzzle.com.mx/viajes/mexico/x",
  kind: "reserva", when: "2027-03-05 · 09:00", option: "En grupo", pax: "2 adultos", estimate: "MXN $2,600",
  name: "Ana Pérez", email: "ana@example.com", phone: "+52 55 1234 5678", hotel: "", comments: "", logoUrl: LOGO, whatsapp: WA, adminUrl: "https://travelpuzzle.com.mx/admin/solicitudes",
};

const CLIENTE: [string, () => Mail, string | null, ("es" | "en")?][] = [
  ["confirmación FREETOUR (booking-email)", () => buildBookingConfirmationEmail(freetour), "FT-2026-1"],
  ["confirmación FREETOUR en inglés", () => buildBookingConfirmationEmail({ ...freetour, lang: "en" }), "FT-2026-1", "en"],
  ["cambio de estado (status-emails)", () => buildStatusEmail(status), "FT-2026-2"],
  ["reseña FREETOUR (review-email)", () => buildReviewRequestEmail({ lang: "es", refNumber: "FT-2026-3", firstName: "Ana", tourTitle: "Free Tour Centro", reviewUrl: "https://travelpuzzle.com.mx/reserva/abc/resena", logoUrl: LOGO, contact: { whatsapp: WA } }), "FT-2026-3"],
  ["voucher de Tangol", () => voucherTangol(tangol), "SOL-20261216-TG01"],
  ["cancelación de Tangol", () => correoCancelacionTangol({ ref: "SOL-20261216-TG02", bookingConfirmation: "TG-9", tripTitle: "Minitrekking", date: "10 ene 2027", firstName: "Ana", language: "es", logoUrl: LOGO, whatsapp: WA }), "SOL-20261216-TG02"],
  ["cancelación de Tangol en inglés", () => correoCancelacionTangol({ ref: "SOL-20261216-TG02", bookingConfirmation: "TG-9", tripTitle: "Minitrekking", date: "Jan 10", firstName: "Ann", language: "en", logoUrl: LOGO, whatsapp: WA }), "SOL-20261216-TG02", "en"],
  ["boleto Big Bus (octo)", () => buildTicketEmail({ ref: "SOL-20261216-BB01", title: "Big Bus Londres", date: "2027-01-10", pax: "2 adultos", firstName: "Ana", logoUrl: LOGO, lang: "es", whatsapp: WA }, { supplierReference: "BB-1", items: [{ kind: "voucher", qr: "QR1", pdfUrl: null }] }), "SOL-20261216-BB01"],
  ["Big Bus: estamos confirmando (octo)", () => buildConfirmingCustomerEmail({ ref: "SOL-20261216-BB02", title: "Big Bus NY", firstName: "Ana", logoUrl: LOGO, whatsapp: WA }), "SOL-20261216-BB02"],
  ["Big Bus: cancelación recibida (octo)", () => buildCancelCustomerEmail({ ref: "SOL-20261216-BB03", title: "Big Bus NY", firstName: "Ana", logoUrl: LOGO, whatsapp: WA }), "SOL-20261216-BB03"],
  ["recordatorio del acompañamiento", () => correoRecordatorio(recordatorio), "SOL-20261216-RC01"],
  ["reseña del acompañamiento", () => correoResenaViaje({ lang: "es", ref: "SOL-20261216-RS01", firstName: "Ana", tourTitle: "City tour", logoUrl: LOGO, whatsapp: WA }), "SOL-20261216-RS01"],
  ["cambio de reserva de Tangol (vigilancia)", () => correoCambioCliente({ ref: "SOL-20261216-VG01", fecha: "2026-12-20", confirmacion: "OX1", tourTitle: "City tour", firstName: "Ana", lang: "es", logoUrl: LOGO, whatsapp: WA }, { tipo: "cancelada" }), "SOL-20261216-VG01"],
  ["bajo solicitud: recibida (aviso-cliente)", () => correoRespaldo(aviso, LOGO)!, "SOL-20261216-AV01"],
  ["bajo solicitud: ¡Confirmado! con voucher (aviso-cliente)", () => correoRespaldo({ ...aviso, estado: "confirmada", confirmacion: "EX-4471", voucher: voucherReserva, whatsapp: null }, LOGO)!, "SOL-20261216-AV01"],
  ["bajo solicitud: no hubo lugar (aviso-cliente)", () => correoRespaldo({ ...aviso, estado: "rechazada" }, LOGO)!, "SOL-20261216-AV01"],
  ["bajo solicitud: en inglés (aviso-cliente)", () => correoRespaldo({ ...aviso, idioma: "en", estado: "vencida" }, LOGO)!, "SOL-20261216-AV01", "en"],
  ["recordatorio de viaje (reservas-proveedor)", () => correoRecordatorioViaje({ idioma: "es", email: "a@b.co", nombre: "Ana", folio: "SOL-20261216-RV01", viaje: "Petra", fecha: "10 ene", dias: 7, datos: [], emergencia: null, whatsapp: WA }, LOGO)!, "SOL-20261216-RV01"],
  ["lista de espera: se liberó un lugar (sin folio: viaje y fecha)", () => buildOfferEmail({ to: "ana@x.mx", nombre: "Ana", titulo: "Free tour por el Centro", fecha: "2027-01-20", hora: "10:00", personas: 2, idioma: "es", expiresAt: "2027-01-10T14:00:00.000Z", reservarUrl: "https://travelpuzzle.com.mx/lista-de-espera/TOK", bajaUrl: "https://travelpuzzle.com.mx/lista-de-espera/TOK?baja=1", logoUrl: LOGO, siteUrl: "https://travelpuzzle.com.mx", whatsapp: WA }), null],
  ["pagos: enlace de pago", () => buildPaymentLinkEmail(pay, "https://checkout.stripe.com/x"), "SOL-20261216-PAY1"],
  ["pagos: recibimos tu pago", () => buildPaidCustomerEmail(pay), "SOL-20261216-PAY1"],
  ["pagos: tarjeta retenida", () => buildHeldCustomerEmail(pay), "SOL-20261216-PAY1"],
  ["pagos: liberamos tu tarjeta", () => buildReleasedCustomerEmail(pay), "SOL-20261216-PAY1"],
  ["solicitud de cotización (request-email)", () => buildRequestCustomerEmail(solicitud, "es"), "SOL-20261216-RQ01"],
];

describe("REQ-11178 REQ-11389: todo correo al cliente lleva el botón de Mila con el folio", () => {
  it.each(CLIENTE)("REQ-11178: %s lleva «Escríbele a Mila por WhatsApp» con el folio", (_n, gen, folio, lang) => {
    conBoton(gen(), folio, lang ?? "es");
  });
  it("REQ-11389: el prellenado del cambio de reserva y del voucher nombran el viaje y lo que quiere el cliente", () => {
    const c = prellenados(correoCambioCliente({ ref: "SOL-9", fecha: "2026-12-20", confirmacion: null, tourTitle: "City tour", firstName: "Ana", lang: "es", logoUrl: LOGO, whatsapp: WA }, { tipo: "cancelada" }).html);
    expect(c).toContain("Hola Mila, tengo la reserva SOL-9 (City tour) y recibí el aviso de cambio y quiero ver mis opciones.");
    expect(prellenados(voucherTangol(tangol).html)).toContain("Hola Mila, tengo la reserva SOL-20261216-TG01 (Minitrekking) y tengo una duda.");
  });
  it("REQ-11389: sin número de WhatsApp los correos nuevos no pintan el botón (ni rompen)", () => {
    const sin: Mail[] = [
      correoCancelacionTangol({ ref: "SOL-1", bookingConfirmation: "TG-9", tripTitle: "x", date: "d", firstName: "Ana", language: "es", logoUrl: LOGO }),
      buildPaidCustomerEmail({ ...pay, whatsapp: undefined }),
      buildCancelCustomerEmail({ ref: "SOL-1", title: "Big Bus", firstName: "Ana", logoUrl: LOGO }),
      correoRespaldo({ ...aviso, whatsapp: null }, LOGO)!,
      correoRecordatorioViaje({ idioma: "es", email: "a@b.co", nombre: "Ana", folio: "SOL-1", viaje: "Petra", fecha: "10 ene", dias: 7, datos: [], emergencia: null }, LOGO)!,
    ];
    for (const m of sin) expect(m.html).not.toContain("data-boton-mila");
  });
});

// ---------------------------------------------------------------- avisos internos
const INTERNOS: [string, () => Mail][] = [
  ["pagos: pago recibido (equipo)", () => buildPaidTeamEmail(pay, "https://travelpuzzle.com.mx/admin/solicitudes")],
  ["pagos: tarjeta retenida (equipo)", () => buildHeldTeamEmail(pay, "https://travelpuzzle.com.mx/admin/solicitudes")],
  ["pagos: retención liberada (equipo)", () => buildReleasedTeamEmail(pay, "https://travelpuzzle.com.mx/admin/solicitudes")],
  ["pagos: retención por vencer (equipo)", () => buildHoldNoticeTeamEmail(pay, "https://travelpuzzle.com.mx/admin/solicitudes", 2)],
  ["nueva solicitud (equipo)", () => buildRequestTeamEmail(solicitud)],
  ["Big Bus (equipo)", () => buildOctoTeamEmail("Pago sin confirmar SOL-1", ["Folio: SOL-1"], LOGO)],
];

describe("REQ-11178: los avisos internos NO llevan el botón de Mila", () => {
  it.each(INTERNOS)("REQ-11178: %s no lleva el botón ni el número del sitio", (_n, gen) => {
    const m = gen();
    expect(m.html).toContain("Aviso interno");
    expect(m.html).not.toContain("data-boton-mila");
    expect(m.html).not.toContain(BOTON_MILA.es);
    expect(m.html).not.toContain(`wa.me/${WA}`);
  });
  it("REQ-11178: el aviso de cambio al PO (vigilancia, texto) no lleva el botón", () => {
    const m = avisoCambioPO({ ref: "SOL-1", fecha: "2026-12-20", confirmacion: "OX1", tourTitle: "City tour" }, { tipo: "cancelada" }, "https://travelpuzzle.com.mx/admin");
    expect(m.text).not.toContain(BOTON_MILA.es);
    expect(m.text).not.toContain("wa.me");
  });
});
