import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { leerCorreoPuntual, prepararCorreoPuntual } from "./correo-puntual";
import { REMITENTE } from "./correo";

const md = readFileSync("docs/proveedores/correos/tangol-2026-12-15-getbookingdetails-500.md", "utf8");
const hilo = "<raiz@mail.gmail.com> <CAO3f=TUAoAuhMMHw0yoOAOvFcEyAMeckd8P9=zNKSQZYei-BwQ@mail.gmail.com>";
const base = { id: "puntual-tangol-2026-12-15-getbookingdetails-500", proveedorId: "tangol", para: ["hernan@tangol.com"], hilo, ahora: "2026-12-16T00:00:00.000Z" };

describe("REQ-11457: correo puntual de Mila a un proveedor", () => {
  it("REQ-11457: lee asunto, idioma y cuerpo del archivo del correo a Tangol", () => {
    const c = leerCorreoPuntual(md);
    expect(c?.asunto).toBe("Re: [Travel Puzzle] - Confirmación de implementación API & Acuerdos Comerciales");
    expect(c?.idioma).toBe("es");
    expect(c?.cuerpo).toContain("ObtenerCodigoDeAgenciaPorEamil");
    expect(leerCorreoPuntual("sin encabezado")).toBeNull();
  });

  it("REQ-11457: sale desde comercial@, responde al último mensaje del hilo, con la firma de Mila (REQ-11470) y SQL que lo registra", () => {
    const r = prepararCorreoPuntual({ ...base, correo: leerCorreoPuntual(md)! });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.correo.from).toBe(REMITENTE);
    expect(r.correo.to).toEqual(["hernan@tangol.com"]);
    expect(r.headers["In-Reply-To"]).toBe("<CAO3f=TUAoAuhMMHw0yoOAOvFcEyAMeckd8P9=zNKSQZYei-BwQ@mail.gmail.com>");
    expect(r.headers["Message-ID"]).toBe(r.messageId);
    expect(r.correo.text).toContain("Mila Sinclair-Moorhead\nComercial, equipo de Travel Puzzle"); // REQ-11470 (INC-039)
    expect(r.correo.text).not.toMatch(/^Adrián Rodvar$/m);
    expect(r.sql).toContain(`'enviado'`);
    expect(r.sql).toContain(`UPDATE "Proveedor" SET "hiloId"=`);
    expect(r.sql).toContain(r.messageId);
    // mismo id = mismo Message-ID: reintentar no duplica
    const r2 = prepararCorreoPuntual({ ...base, correo: leerCorreoPuntual(md)! });
    expect(r2.ok && r2.messageId).toBe(r.messageId);
  });

  it("REQ-11457: no sale si trae algo prohibido en un seguimiento (netos, comisión)", () => {
    const r = prepararCorreoPuntual({ ...base, correo: { asunto: "Hola", idioma: "es", cuerpo: "Revisa la comisión del tour." } });
    expect(r.ok).toBe(false);
  });
});
