// REQ-11295: lectura de Gmail (pura): consulta por proveedor, normalización de users.threads.get, citado y deduplicación.
import { describe, expect, it } from "vitest";
import { DIAS, MARCA_GMAIL, TOPES, adjuntosABajar, consultaProveedor, decodificarBase64Url, diasDesde, direcciones, leerCredencial, mensajesDeHilo, nuevos, quitarCitado } from "./gmail";
import { DOMINIO, PROVEEDOR_CORREO, b64url, hilo, mensaje } from "./gmail-fixtures";

const HOY = "2026-12-11T18:00:00.000Z";
const T = Date.parse("2026-12-10T15:00:00.000Z");

describe("REQ-11295 credencial", () => {
  it("REQ-11295: solo acepta el JSON completo {client_id, client_secret, refresh_token}; sin él, null (apagado)", () => {
    expect(leerCredencial(undefined)).toBeNull();
    expect(leerCredencial("no-json")).toBeNull();
    expect(leerCredencial(JSON.stringify({ client_id: "a", client_secret: "b" }))).toBeNull();
    expect(leerCredencial(JSON.stringify({ client_id: "a", client_secret: "b", refresh_token: " " }))).toBeNull();
    expect(leerCredencial(JSON.stringify({ client_id: "a", client_secret: "b", refresh_token: "c", extra: 1 }))).toEqual({ client_id: "a", client_secret: "b", refresh_token: "c" });
  });
});

describe("REQ-11295 consulta de Gmail por proveedor", () => {
  it("REQ-11295: from/to/cc de sus correos y dominios propios, con newer_than desde la última lectura (+1 día de margen)", () => {
    const q = consultaProveedor({ correos: [PROVEEDOR_CORREO], dominios: [DOMINIO] }, "2026-12-08T18:00:00.000Z", HOY);
    expect(q).toBe(`{from:${PROVEEDOR_CORREO} to:${PROVEEDOR_CORREO} cc:${PROVEEDOR_CORREO} from:${DOMINIO} to:${DOMINIO} cc:${DOMINIO}} newer_than:4d`);
  });

  it("REQ-11295: sin lectura previa, 30 días; nunca más de 90 ni menos de 1", () => {
    expect(diasDesde(null, HOY)).toBe(DIAS.porOmision);
    expect(diasDesde("2025-01-01T00:00:00.000Z", HOY)).toBe(DIAS.maximo);
    expect(diasDesde(HOY, HOY)).toBe(1);
  });

  it("REQ-11295: un dominio público no entra como dominio, los correos que rebotaron tampoco, y FREETOUR o un bloqueado nunca", () => {
    const q = consultaProveedor({ correos: ["dueno@gmail.com", "malo@ejemplo-dmc.test"], dominios: ["gmail.com"], correosInvalidos: ["MALO@ejemplo-dmc.test"] }, null, HOY);
    expect(q).toBe("{from:dueno@gmail.com to:dueno@gmail.com cc:dueno@gmail.com} newer_than:30d");
    expect(consultaProveedor({ correos: ["x@freetour.com"], dominios: ["freetour.com"] }, null, HOY)).toBeNull();
    expect(consultaProveedor({ correos: [PROVEEDOR_CORREO], dominios: [], bloqueado: true }, null, HOY)).toBeNull();
    expect(consultaProveedor({ correos: [], dominios: [] }, null, HOY)).toBeNull();
  });
});

describe("REQ-11295 normalización de users.threads.get (format=full)", () => {
  const h = hilo("h1", [
    mensaje({ id: "g2", messageId: "<b2@ejemplo-dmc.test>", inReplyTo: "<a1@travelpuzzle.com.mx>", references: "<a1@travelpuzzle.com.mx>", de: `Ventas Ejemplo <${PROVEEDOR_CORREO}>`, para: "Adrián <adrianrodvar@travelpuzzle.com.mx>", cc: "claulet@travelpuzzle.com.mx, Otro <otro@ejemplo-dmc.test>",
      fechaMs: T + 3_600_000, texto: "Hola Adrián, te mando la lista de tarifas.\n\nEl mié, 9 dic 2026 a las 10:00, Adrián <adrianrodvar@travelpuzzle.com.mx> escribió:\n> ¿Nos mandas la lista?", auth: ["mx.google.com; dkim=pass; spf=pass", "server.anterior; spf=fail"],
      adjuntos: [{ nombre: "Tarifas 2027.pdf", mime: "application/pdf", id: "att-1", size: 2048 }, { nombre: "logo.gif", mime: "image/gif", id: "att-2", size: 100 }] }),
    mensaje({ id: "g1", messageId: "<a1@travelpuzzle.com.mx>", de: "Adrián <adrianrodvar@travelpuzzle.com.mx>", para: PROVEEDOR_CORREO, fechaMs: T, texto: "¿Nos mandas la lista?", labels: ["SENT"] }),
    mensaje({ id: "g3", messageId: "<borr@x>", de: "adrianrodvar@travelpuzzle.com.mx", para: PROVEEDOR_CORREO, fechaMs: T + 7_200_000, texto: "borrador", labels: ["DRAFT"] }),
  ]);

  it("REQ-11295: Message-ID, In-Reply-To, References, de, para, cc, fecha, asunto y texto plano sin lo citado; ordenados y sin borradores", () => {
    const [a, b] = mensajesDeHilo(h);
    expect(mensajesDeHilo(h)).toHaveLength(2);
    expect(a).toMatchObject({ gmailId: "g1", messageId: "<a1@travelpuzzle.com.mx>", enviadoPorNosotros: true, fecha: new Date(T).toISOString() });
    expect(b).toMatchObject({
      gmailId: "g2", hiloId: "h1", messageId: "<b2@ejemplo-dmc.test>", inReplyTo: "<a1@travelpuzzle.com.mx>", references: ["<a1@travelpuzzle.com.mx>"],
      de: PROVEEDOR_CORREO, para: ["adrianrodvar@travelpuzzle.com.mx"], cc: ["claulet@travelpuzzle.com.mx", "otro@ejemplo-dmc.test"],
      asunto: "Alta de proveedor", texto: "Hola Adrián, te mando la lista de tarifas.", enviadoPorNosotros: false, fecha: new Date(T + 3_600_000).toISOString(),
    });
  });

  it("REQ-11295: lista de adjuntos (nombre, mime, attachmentId, tamaño); solo se bajan documentos del proveedor", () => {
    const b = mensajesDeHilo(h)[1];
    expect(b.adjuntos).toEqual([
      { nombre: "Tarifas 2027.pdf", mime: "application/pdf", attachmentId: "att-1", tamano: 2048 },
      { nombre: "logo.gif", mime: "image/gif", attachmentId: "att-2", tamano: 100 },
    ]);
    expect(adjuntosABajar(b, "ejemplo").map((x) => x.nombre)).toEqual(["Tarifas 2027.pdf"]);
    expect(adjuntosABajar({ ...b, adjuntos: [{ ...b.adjuntos[0], tamano: TOPES.bytesAdjunto + 1 }] }, "ejemplo")).toEqual([]);
    expect(adjuntosABajar({ ...b, enviadoPorNosotros: true }, "ejemplo")).toEqual([]);
  });

  it("REQ-11295: solo la primera Authentication-Results (la de Gmail) llega a los encabezados", () => {
    const b = mensajesDeHilo(h)[1];
    expect(b.encabezados["Authentication-Results"]).toBe("mx.google.com; dkim=pass; spf=pass");
  });

  it("REQ-11295: lo que manda el buzón de Gmail (etiqueta SENT o su propia dirección) cuenta como nuestro", () => {
    const m = mensaje({ id: "g9", messageId: "<z@mail.gmail.com>", de: "Travel Puzzle <buzon@gmail.com>", para: PROVEEDOR_CORREO, fechaMs: T, texto: "Hola", auth: ["mx.google.com; dkim=pass header.i=@gmail.com"] /* REQ-12255 */ });
    expect(mensajesDeHilo(hilo("h9", [m]), "buzon@gmail.com")[0].enviadoPorNosotros).toBe(true);
    expect(mensajesDeHilo(hilo("h9", [m]))[0].enviadoPorNosotros).toBe(false);
  });

  it("REQ-11295: sin texto plano usa el HTML sin etiquetas ni blockquote; sin Message-ID usa uno estable de Gmail", () => {
    const m = mensaje({ id: "g7", de: PROVEEDOR_CORREO, para: "comercial@travelpuzzle.com.mx", fechaMs: T, html: "<div>Gracias &amp; saludos<br>Equipo</div><blockquote>citado</blockquote>" });
    const [n] = mensajesDeHilo(hilo("h7", [m]));
    expect(n.texto).toBe("Gracias & saludos\nEquipo");
    expect(n.messageId).toBe("<gmail-g7@mail.gmail.com>");
  });

  it("REQ-11295: decodifica base64url con acentos (UTF-8) y bytes binarios", () => {
    expect(new TextDecoder().decode(decodificarBase64Url(b64url("Información ñ")))).toBe("Información ñ");
    expect([...decodificarBase64Url(b64url(new Uint8Array([251, 255, 0, 62])))]).toEqual([251, 255, 0, 62]);
  });
});

describe("REQ-11295 texto citado y direcciones", () => {
  it("REQ-11295: corta en «On … wrote:» (aunque venga en dos líneas), «Original Message» y el bloque De/Enviado de Outlook", () => {
    expect(quitarCitado("Listo.\n\nOn Wed, Dec 9, 2026 at 10:00 AM Adrián <a@b.test>\nwrote:\n> hola")).toBe("Listo.");
    expect(quitarCitado("Va.\n-----Original Message-----\nFrom: x")).toBe("Va.");
    expect(quitarCitado("Ok.\n\nDe: Adrián <a@b.test>\nEnviado: miércoles\nPara: x\n\nhola")).toBe("Ok.");
    expect(quitarCitado("Ok.\n\nDe: Mila <a@b.test>\nEnviado el: domingo\nPara: x\n\nhola")).toBe("Ok.");
    expect(quitarCitado("Ok.\n\nDe : Mila <a@b.test>\nEnvoyé : lundi\nÀ : x\n\nhola")).toBe("Ok.");
    expect(quitarCitado("Ok.\n\n-----原始邮件-----\n发件人:\"Mila\" <a@b.test>\nhola")).toBe("Ok.");
    expect(quitarCitado("De: lunes a viernes abrimos.\nGracias")).toBe("De: lunes a viernes abrimos.\nGracias");
    expect(quitarCitado("Arriba\n> citado\nAbajo")).toBe("Arriba\nAbajo");
  });

  it("REQ-11295: saca las direcciones de «Nombre <a@b>, c@d» en minúsculas y sin repetir", () => {
    expect(direcciones('"Ventas, Ejemplo" <Ventas@Ejemplo-DMC.test>, otro@ejemplo-dmc.test, ventas@ejemplo-dmc.test')).toEqual([PROVEEDOR_CORREO, "otro@ejemplo-dmc.test"]);
    expect(direcciones(undefined)).toEqual([]);
  });
});

describe("REQ-11295 deduplicación por Message-ID", () => {
  it("REQ-11295: quita lo que ya está en ProveedorMensaje y lo repetido dentro del lote", () => {
    const h = hilo("h1", [
      mensaje({ id: "g1", messageId: "<a@x.test>", de: PROVEEDOR_CORREO, para: "comercial@travelpuzzle.com.mx", fechaMs: T, texto: "1" }),
      mensaje({ id: "g2", messageId: "<b@x.test>", de: PROVEEDOR_CORREO, para: "comercial@travelpuzzle.com.mx", fechaMs: T + 1, texto: "2" }),
    ]);
    const ms = mensajesDeHilo(h);
    expect(nuevos([...ms, ms[1]], ["<a@x.test>"]).map((m) => m.messageId)).toEqual(["<b@x.test>"]);
  });

  it("REQ-11295: la marca de origen es «[gmail]»", () => { expect(MARCA_GMAIL).toBe("[gmail]"); });
});

describe("REQ-12536: el secreto acepta el puente de permiso", () => {
  const url = "https://script.google.com/macros/s/AKfycb_x-1/exec";
  const llave = "k".repeat(32);
  it("REQ-12536: {url, llave} válido se lee y no se cuelan campos de más", () => {
    expect(leerCredencial(JSON.stringify({ url, llave, extra: 1 }))).toEqual({ url, llave });
  });
  it("REQ-12536: incompleto, llave corta o dirección que no es de Apps Script no vale", () => {
    for (const v of [{ url }, { llave }, { url, llave: "corta" }, { url: "https://evil.test/exec", llave }, { url: "https://script.google.com.evil.test/macros/s/a/exec", llave }, { url: url.replace("https", "http"), llave }])
      expect(leerCredencial(JSON.stringify(v))).toBeNull();
  });
});
