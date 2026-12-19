// REQ-11421: un boletín promocional del proveedor (HubSpot, Mailchimp…) que no responde a nuestro hilo no es una respuesta.
import { describe, it, expect } from "vitest";
import { senalesMasivo, respondeANuestroHilo, esBoletin, reclasificarComoBoletin } from "./boletin";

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

// REQ-11655 / REQ-11656: como quedaron en D1 (ProveedorMensaje), 18-12-2026.
const tcd = { de: "ventas@tcdoperadora.mx", asunto: "Encantos de España: 9 días desde 1,795 EUR ✈️",
  texto: "‌     ͏ ‌     ͏ ‌     ͏ ‌    ­ ­ ­ ­ ­ ­ ­ ­ ­ ­ ­ ­\nENCANTOS DE ESPAÑA 9 días", encabezados: { "Message-ID": "<013d01dd8d0a$1d796fb0$586c4f10$@tcdoperadora.mx>" } };
const extime = { de: "amandine@extime.com", asunto: "Best Wishes for 2027 from Extime Travel",
  texto: "Dear Partner,\n\nOn behalf of the entire Extime Travel team, we wish you a wonderful festive season.",
  encabezados: { "Message-ID": "<MR1P264MB15889EC8605FAFEA125D9BAEF75F2@MR1P264MB1588.FRAP264.PROD.OUTLOOK.COM>" } };
const eurowelcome = { de: "info@eurowelcome.es", asunto: "Catálogo Anglovision Tours 2027/28",
  texto: "View this email in your browser (https://mailchi.mp/eurowelcome/circuitos)\n\nCatálogo 2027", encabezados: {} };
const buendia = { de: "agencias@buendiatours.com", asunto: "Mejoras | Agencias | buendía",
  texto: "Buenas tardes,\n\nEstamos trabajando en mejoras.\n\nSi no deseas recibir más correos, puedes darte de baja aquí.", encabezados: {} };

describe("REQ-11655: el cuerpo distingue envío masivo de respuesta real, para todos los proveedores", () => {
  it("REQ-11655: preencabezado invisible (TCD), «Dear Partner» (Extime), «ver en el navegador» (Eurowelcome) y «darse de baja» (Buendía) son señales aunque no haya encabezados de lista", () => {
    expect(senalesMasivo(tcd)).toContain("cuerpo:preencabezado");
    expect(senalesMasivo(extime)).toContain("cuerpo:saludo-generico");
    expect(senalesMasivo(eurowelcome)).toContain("cuerpo:ver-en-navegador");
    expect(senalesMasivo(buendia)).toContain("cuerpo:baja");
    for (const c of [tcd, extime, eurowelcome, buendia]) expect(esBoletin(c, { hiloId: null })).toBe(true);
  });
  it("REQ-11655: respuestas reales de cinco proveedores (DC, Jordan, OKU, Tangol, Buendía) no traen señales y siguen siendo respuesta", () => {
    const reales = [
      { de: "paulina@destinocolombia.com", asunto: "Re: Travel Puzzle (México)", texto: "Cordial saludo, Mila:\n\nAgradezco mucho su respuesta y gestión." },
      { de: "sales2@jordanexperience.com", asunto: "RE: ¡Nos vemos en FITUR 2027!", texto: "Estimada Mila,\n\nEspero que tú y todo el equipo estén muy bien." },
      { de: "irene@okujapan.com", asunto: "Re: Strategic Collaboration Proposal", texto: "HI Mila,\n\nThank you for your email and nice to e-meet you!" },
      { de: "hernan@tangol.com", asunto: "Re: [Travel Puzzle] - Confirmación", texto: "Hola, las reservas y cancelaciones quedaron bien." },
      { de: "agencias@buendiatours.com", asunto: "Re: Mejoras | Agencias | buendía", texto: "Buenos días desde España, Mila:\n\nEn primer lugar, muchas gracias." },
    ];
    for (const c of reales) { expect(senalesMasivo({ ...c, encabezados: {} })).toEqual([]); expect(esBoletin({ ...c, encabezados: {} }, { hiloId: null })).toBe(false); }
  });
  it("REQ-11655: un «Dear Partner» que contesta nuestro hilo sigue siendo respuesta", () => {
    expect(esBoletin({ ...extime, encabezados: { "In-Reply-To": "<abc@travelpuzzle.com.mx>" } }, { hiloId: null })).toBe(false);
  });
});

describe("REQ-11656: reclasificar lo histórico mal marcado como respuesta", () => {
  const fila = (id: string, asunto: string, resumen: string, tipo = "respuesta", direccion = "entrada") => ({ id, asunto, resumen, tipo, direccion });
  it("REQ-11656: TCD y Extime pasan a boletín; una respuesta con «Re:» o sin señales, un envío nuestro y un boletín ya marcado no se tocan", () => {
    const filas = [
      fila("tcd", tcd.asunto, "[gmail] " + tcd.texto),
      fila("extime", extime.asunto, "[gmail] " + extime.texto),
      fila("eurorutas", "Re: Travel Puzzle (México) – Reactivar la integración", "Hola, buen día\n\nGracias por su correo. Para darse de baja…"),
      fila("exotic", "Acuerdo Travel Puzzle – Exotic Escapes v3", "Buenos Dias Adrian, Por favor encuentre adjunta la documentación."),
      fila("nuestro", "Novedades", "Dear Partner, …", "manual", "salida"),
      fila("ya", "Catálogo", "View this email in your browser", "boletin"),
    ];
    expect(reclasificarComoBoletin(filas)).toEqual(["tcd", "extime"]);
  });
});
