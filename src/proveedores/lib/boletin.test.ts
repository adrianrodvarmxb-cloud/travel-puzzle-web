// REQ-11421: un boletín promocional del proveedor (HubSpot, Mailchimp…) que no responde a nuestro hilo no es una respuesta.
import { describe, it, expect } from "vitest";
import { senalesMasivo, respondeANuestroHilo, esBoletin } from "./boletin";

// Como llegaron el 12-12-2026 (D1: ProveedorMensaje de destino-colombia, Message-ID @bf04x.hubspotemail.net).
const destinoColombia = {
  de: "comercial@destinocolombia.com",
  asunto: "🚨✈️ ¡3ra Noche GRATIS! AHORA MEJOR PRECIO, Medellín en súper oferta",
  texto: "¡Disfruta esta OFERTA ESPECIAL en Medellín!\n\nOfertas hoteles (https://mail.destinocolombia.com/e3t/Ctc/5J+113/d5-BDn04/VW)",
  encabezados: {
    "Message-ID": "<1796914720955.b85d1df2-b59c-4449-8f35-7333d91c30b3@bf04x.hubspotemail.net>",
    "List-Unsubscribe": "<https://mail.destinocolombia.com/hs/manage-preferences/unsubscribe?d=x>",
    "X-HS-Cid": "abc",
  },
};
// Eurorutas por Mailchimp (rsgsv.net), sin List-Unsubscribe en el ejemplo para probar las otras señales.
const eurorutas = {
  de: "info@eurorutas.com", asunto: "Triángulo Europeo: una ruta para enamorarte de Europa",
  texto: "https://eurorutas.com\n\n** TRIÁNGULO EUROPEO\nhttps://eurorutas.us1.list-manage.com/track/click?u=1",
  encabezados: { "Message-ID": "<1bc0a1c87ddaabfc03d2e00cb.a98c9cee1e.20261209135946@mail172.sea101.rsgsv.net>", "X-MC-User": "1bc0a1" },
};
// Una persona del proveedor que contesta nuestro hilo, con firma llena de enlaces de seguimiento.
const respuestaReal = {
  de: "reservas5@destinocolombia.com", asunto: "RE: Travel Puzzle · alta",
  texto: "Hola Adrián, les mando los términos 2027 adjuntos.\n\nSaludos,\nLaura\nhttps://mail.destinocolombia.com/e3t/Ctc/firma",
  encabezados: { "In-Reply-To": "<borrador-123.abcd1234@travelpuzzle.com.mx>", "List-Unsubscribe": "<mailto:x@y>" },
};

describe("REQ-11421: señales de envío masivo", () => {
  it("REQ-11421: el boletín de HubSpot de Destino Colombia trae señales de envío masivo", () => {
    const s = senalesMasivo(destinoColombia);
    expect(s).toEqual(expect.arrayContaining(["list-unsubscribe", "esp:hubspot", "seguimiento"]));
  });
  it("REQ-11421: el boletín de Mailchimp de Eurorutas trae señales aunque no traiga List-Unsubscribe", () => {
    expect(senalesMasivo(eurorutas)).toEqual(expect.arrayContaining(["esp:mailchimp"]));
  });
  it("REQ-11421: Precedence bulk/list, List-Id y remitente noreply/newsletter cuentan como señales", () => {
    expect(senalesMasivo({ de: "a@b.com", asunto: "x", texto: "", encabezados: { Precedence: "list" } })).toContain("precedence");
    expect(senalesMasivo({ de: "a@b.com", asunto: "x", texto: "", encabezados: { "List-Id": "<news.b.com>" } })).toContain("list-id");
    expect(senalesMasivo({ de: "newsletter@news.b.com", asunto: "x", texto: "", encabezados: {} })).toContain("remitente");
    expect(senalesMasivo({ de: "no-reply@b.com", asunto: "x", texto: "", encabezados: {} })).toContain("remitente");
  });
  it("REQ-11421: un correo personal sin encabezados de lista no trae señales; un enlace suelto de seguimiento no basta", () => {
    expect(senalesMasivo({ de: "laura@destinocolombia.com", asunto: "Tarifas", texto: "Hola, van las tarifas.", encabezados: {} })).toEqual([]);
    expect(senalesMasivo({ de: "laura@destinocolombia.com", asunto: "Tarifas", texto: "Hola.\nhttps://mail.destinocolombia.com/e3t/Ctc/firma", encabezados: {} })).toEqual([]);
  });
});

describe("REQ-11421: ¿responde a un hilo nuestro?", () => {
  it("REQ-11421: In-Reply-To o References con un Message-ID nuestro, del hilo del proveedor o ya registrado → sí", () => {
    expect(respondeANuestroHilo({ "In-Reply-To": "<x.1@travelpuzzle.com.mx>" }, null)).toBe(true);
    expect(respondeANuestroHilo({ References: "<raiz@mail.gmail.com> <otro@b.com>" }, "<raiz@mail.gmail.com>")).toBe(true);
    expect(respondeANuestroHilo({ "in-reply-to": "<z@mail.gmail.com>" }, null, ["<z@mail.gmail.com>"])).toBe(true);
  });
  it("REQ-11421: sin In-Reply-To ni References, o apuntando a algo ajeno → no", () => {
    expect(respondeANuestroHilo({}, "<raiz@x>")).toBe(false);
    expect(respondeANuestroHilo({ "In-Reply-To": "<ajeno@hubspotemail.net>" }, "<raiz@x>")).toBe(false);
  });
});

describe("REQ-11421: esBoletin", () => {
  it("REQ-11421: los boletines de Destino Colombia y Eurorutas (fuera de nuestro hilo) son boletín", () => {
    expect(esBoletin(destinoColombia, { hiloId: "<1796914721987.781f8dc3@bf04x.hubspotemail.net>" })).toBe(true);
    expect(esBoletin(eurorutas, { hiloId: "<f75124d62320a42615d3a327cd1c7c75@eurorutas.com>" })).toBe(true);
  });
  it("REQ-11421: una persona que responde a nuestro hilo sigue siendo respuesta aunque su firma traiga enlaces y List-Unsubscribe", () => {
    expect(esBoletin(respuestaReal, { hiloId: null })).toBe(false);
  });
  it("REQ-11421: un correo nuevo de una persona (sin hilo y sin señales) sigue siendo respuesta", () => {
    expect(esBoletin({ de: "laura@destinocolombia.com", asunto: "Hola", texto: "Les escribo por la alta.", encabezados: {} }, { hiloId: null })).toBe(false);
  });
});
