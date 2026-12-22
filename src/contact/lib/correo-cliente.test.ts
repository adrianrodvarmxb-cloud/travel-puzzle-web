import { describe, expect, it } from "vitest";
import { CORREO_CLIENTE_ON, TOPE_DIARIO, asuntoRe, encabezadosHilo, quitarCitado, respuestaMilaEmail } from "./correo-cliente";
import { leerEtiquetaLead } from "./seguimiento";
import { urlCorreoCliente } from "../correo-cliente-deps";

const COD = "0123456789abcdef0123456789abcdef";

describe("REQ-11697: reglas del correo del cliente del formulario", () => {
  it("REQ-11697: encendido (REQ-11693, PO 22-12-2026) y el tope es de 5 respuestas al día", () => {
    expect(CORREO_CLIENTE_ON).toBe(true);
    expect(TOPE_DIARIO).toBe(5);
  });

  it("REQ-11697: a Mila le llega solo lo que escribió la persona, sin lo citado", () => {
    const t = "Hola, ¿tienen tours a Oaxaca?\n¿Y precios?\n\nEl sáb, 20 dic 2026 a las 10:00, Mila · Travel Puzzle <comercial@travelpuzzle.com.mx> escribió:\n> Recibimos tu mensaje\n> Gracias";
    expect(quitarCitado(t)).toBe("Hola, ¿tienen tours a Oaxaca?\n¿Y precios?");
    expect(quitarCitado("Sí, gracias\n> línea citada\nOn Sat, Dec 20, 2026 Mila wrote:\n> x")).toBe("Sí, gracias");
    expect(quitarCitado("Me interesa\n\n-----Original Message-----\nFrom: comercial@travelpuzzle.com.mx")).toBe("Me interesa");
    expect(quitarCitado("> solo citado")).toBe("");
  });

  it("REQ-11697: la respuesta va en el mismo hilo («Re:», In-Reply-To y References)", () => {
    expect(asuntoRe("Travel Puzzle / Recibimos tu mensaje")).toBe("Re: Travel Puzzle / Recibimos tu mensaje");
    expect(asuntoRe("RE: hola")).toBe("RE: hola");
    expect(encabezadosHilo("<b@x>", ["<a@tp>"])).toEqual({ "In-Reply-To": "<b@x>", References: "<a@tp> <b@x>" });
    expect(encabezadosHilo("", [])).toEqual({});
  });

  it("REQ-11697: el correo de vuelta lleva el texto de Mila, el botón con el código del lead y su firma", () => {
    const e = respuestaMilaEmail("Con gusto.\n\nDime fechas.", { id: COD, idioma: "es", tipo: "contacto", tema: "viaje" }, { asunto: "Recibimos tu mensaje", whatsapp: "525536490320", logoUrl: "https://x/l.png" });
    expect(e.subject).toBe("Re: Recibimos tu mensaje");
    expect(e.text.startsWith("Con gusto.\n\nDime fechas.")).toBe(true);
    expect(e.text).toContain("Mila Sinclair-Moorhead");
    expect(e.html).toContain("Seguir por WhatsApp con Mila");
    const wa = decodeURIComponent(/https:\/\/wa\.me\/525536490320\?text=(\S+)/.exec(e.text)![1]);
    expect(leerEtiquetaLead(wa)).toBe(COD);
    expect(e.html).not.toMatch(/<script/);
  });

  it("REQ-11697: Mila se pide solo por https, a la ruta del correo", () => {
    expect(urlCorreoCliente("https://mila.example/api/avisos/reserva")).toBe("https://mila.example/api/avisos/correo-cliente");
    expect(urlCorreoCliente("http://mila.example")).toBeNull();
    expect(urlCorreoCliente(undefined)).toBeNull();
  });
});
