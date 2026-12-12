// REQ-11291: Message-ID propio y cadena de References del hilo con cada proveedor (puro).
import { describe, expect, it } from "vitest";
import { cabecerasHilo, cadenaEntrante, encadenar, encabezadosEnvio, idsDeCadena, mensajeIdPropio, MAX_IDS_HILO, MAX_LARGO_HILO, ultimoDelHilo } from "./hilo";

describe("REQ-11291: Message-ID propio", () => {
  it("REQ-11291: es estable para el mismo correo, cambia con otro, y va en nuestro dominio con el id del borrador", () => {
    const a = mensajeIdPropio("borrador-b1", "r@tangol.com|Re: Tangol");
    expect(a).toMatch(/^<borrador-b1\.[0-9a-f]{8}@travelpuzzle\.com\.mx>$/);
    expect(mensajeIdPropio("borrador-b1", "r@tangol.com|Re: Tangol")).toBe(a);
    expect(mensajeIdPropio("borrador-b2", "r@tangol.com|Re: Tangol")).not.toBe(a);
    expect(mensajeIdPropio("borrador-b1", "otro")).not.toBe(a);
  });
  it("REQ-11291: limpia caracteres que no caben en un Message-ID", () => {
    expect(mensajeIdPropio("a b<c>@d", "")).toMatch(/^<abcd\.[0-9a-f]{8}@travelpuzzle\.com\.mx>$/);
    expect(mensajeIdPropio("", "")).toMatch(/^<correo\./);
  });
});

describe("REQ-11291: cadena del hilo", () => {
  it("REQ-11291: lee ids con o sin <> y da el último", () => {
    expect(idsDeCadena("<a@x> <b@x>")).toEqual(["<a@x>", "<b@x>"]);
    expect(idsDeCadena("a@x")).toEqual(["<a@x>"]);
    expect(idsDeCadena(null)).toEqual([]);
    expect(ultimoDelHilo("<a@x> <b@x>")).toBe("<b@x>");
    expect(ultimoDelHilo("")).toBeNull();
  });
  it("REQ-11291: acumula la cadena guardada más el nuevo, sin repetidos", () => {
    expect(encadenar("<a@x>", "<b@x>")).toBe("<a@x> <b@x>");
    expect(encadenar("<a@x> <b@x>", "<c@x>")).toBe("<a@x> <b@x> <c@x>");
    expect(encadenar("<a@x> <b@x>", "<a@x>")).toBe("<b@x> <a@x>");
    expect(encadenar(null, "<a@x>")).toBe("<a@x>");
  });
  it("REQ-11291: con tope conserva la raíz y los más recientes", () => {
    let c = "";
    for (let i = 0; i < 40; i++) c = encadenar(c, `<m${i}.${"x".repeat(30)}@travelpuzzle.com.mx>`);
    const ids = idsDeCadena(c);
    expect(ids[0]).toContain("<m0.");
    expect(ids[ids.length - 1]).toContain("<m39.");
    expect(ids.length).toBeLessThanOrEqual(MAX_IDS_HILO);
    expect(c.length).toBeLessThanOrEqual(MAX_LARGO_HILO);
  });
  it("REQ-11291: References lleva toda la cadena e In-Reply-To el último (antes solo el último)", () => {
    expect(cabecerasHilo("<a@x> <b@x> <c@x>")).toEqual({ "In-Reply-To": "<c@x>", References: "<a@x> <b@x> <c@x>" });
    expect(cabecerasHilo("<h@x>")).toEqual({ "In-Reply-To": "<h@x>", References: "<h@x>" });
    expect(cabecerasHilo(undefined)).toBeUndefined();
  });
});

describe("REQ-11291: cadena al llegar un correo", () => {
  it("REQ-11291: si trae References, manda la del remitente más su Message-ID", () => {
    expect(cadenaEntrante("<viejo@x>", { References: "<a@x> <b@x>", "In-Reply-To": "<b@x>" }, "<r@prov>")).toBe("<a@x> <b@x> <r@prov>");
  });
  it("REQ-11291: solo In-Reply-To a nuestra cadena: acumula hasta ese mensaje", () => {
    expect(cadenaEntrante("<a@x> <b@x>", { "in-reply-to": "<b@x>" }, "<r@prov>")).toBe("<a@x> <b@x> <r@prov>");
    expect(cadenaEntrante("<a@x> <b@x>", { "In-Reply-To": "<a@x>" }, "<r@prov>")).toBe("<a@x> <r@prov>");
  });
  it("REQ-11291: In-Reply-To a otro mensaje empieza en ese; sin respuesta, hilo nuevo", () => {
    expect(cadenaEntrante("<a@x>", { "In-Reply-To": "<otro@y>" }, "<r@prov>")).toBe("<otro@y> <r@prov>");
    expect(cadenaEntrante("<a@x>", {}, "<r@prov>")).toBe("<r@prov>");
    expect(cadenaEntrante("<a@x>", undefined, "<adri@x>")).toBe("<adri@x>");
  });
});

describe("REQ-11291: encabezados del envío por Resend", () => {
  it("REQ-11291: un borrador manda su Message-ID propio y la cadena completa", () => {
    const r = encabezadosEnvio({ idempotencyKey: "borrador-b1", subject: "Re: Tangol", to: ["r@tangol.com"], inReplyTo: "<a@x> <b@x>" });
    expect(r.messageId).toMatch(/^<borrador-b1\.[0-9a-f]{8}@travelpuzzle\.com\.mx>$/);
    expect(r.headers).toEqual({ "Message-ID": r.messageId, "In-Reply-To": "<b@x>", References: "<a@x> <b@x>" });
    expect(encabezadosEnvio({ idempotencyKey: "borrador-b1", subject: "Re: Tangol", to: ["r@tangol.com"] }).messageId).toBe(r.messageId);
  });
  it("REQ-11291: sin hilo solo lleva Message-ID; sin llave, uno nuevo; si el correo ya trae Message-ID, se respeta", () => {
    expect(encabezadosEnvio({ subject: "Aviso", to: ["a@b"] }, () => "u1").headers).toEqual({ "Message-ID": expect.stringMatching(/^<correo-u1\./) });
    expect(encabezadosEnvio({ messageId: "<fijo@travelpuzzle.com.mx>", subject: "x", to: ["a@b"] }).messageId).toBe("<fijo@travelpuzzle.com.mx>");
  });
});
