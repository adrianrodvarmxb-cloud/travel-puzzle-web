import { describe, expect, it } from "vitest";
import {
  CORREO_TRAVEL_PUZZLE, TITULOS_CONTACTOS, contactosHtml, contactosTexto, contactosVoucher, filaOperador, lineaOperador, telefonoOperador,
} from "./contactos-voucher";
import { WHATSAPP_DISPLAY } from "@/search/lib/suggest-copy";
import { operadorDeFuentes } from "./operado-en-destino";

describe("contactos del voucher y la confirmación (REQ-11191, REQ-11133)", () => {
  it("REQ-11191: con teléfono del operador salen dos bloques, primero Travel Puzzle y después el día del tour", () => {
    const b = contactosVoucher({ lang: "es", operador: "Tangol Tours", telefonoOperador: telefonoOperador("tangol"), puntoEncuentro: "Av. Corrientes 1234" });
    expect(b.map((x) => x.uso)).toEqual(["reserva", "dia-del-tour"]);
    expect(b[0].titulo).toBe("Para tu reserva (cambios, cancelación, dudas)");
    expect(b[1].titulo).toBe("El día del tour (si no encuentras el punto de encuentro o vas tarde)");
    expect(b[0].filas.map((f) => f.valor)).toEqual([WHATSAPP_DISPLAY, CORREO_TRAVEL_PUZZLE, "escríbele a Mila por este WhatsApp; ella contacta al operador"]);
    expect(b[0].filas[0].etiqueta).toContain("Mila");
    expect(b[1].filas.map((f) => f.valor)).toEqual(["Av. Corrientes 1234", "+54 9 11 4991-4035", "+54 9 11 6235-9999", "Si el operador no responde, escríbele a Mila."]);
    expect(b[1].filas[1].etiqueta).toBe("Teléfono del operador (Tangol Tours)");
  });

  it("REQ-11191: sin teléfono del operador, el bloque del día del tour no sale (no se inventa)", () => {
    const b = contactosVoucher({ lang: "es", operador: "Big Bus Tours", telefonoOperador: telefonoOperador("bigbus-octo"), puntoEncuentro: "Stop 1" });
    expect(b.map((x) => x.uso)).toEqual(["reserva"]);
    expect(contactosTexto(b).join("\n")).not.toContain("El día del tour");
  });

  it("REQ-11191: versión en inglés", () => {
    const b = contactosVoucher({ lang: "en", operador: "Tangol Tours", telefonoOperador: telefonoOperador("tangol"), puntoEncuentro: "Hotel X", recogida: true });
    expect(b[0].titulo).toBe("For your booking (changes, cancellations, questions)");
    expect(b[1].titulo).toBe("On the day of the tour (if you can't find the meeting point or are running late)");
    expect(b[1].filas[0].etiqueta).toBe("Pick-up");
    expect(b[1].filas[1].etiqueta).toBe("Operator phone (Tangol Tours)");
    expect(TITULOS_CONTACTOS.en.reserva).toBe(b[0].titulo);
  });

  it("REQ-11191: el WhatsApp de la variable manda; uno inválido cae a la constante del sitio", () => {
    expect(contactosVoucher({ lang: "es", whatsapp: "5215512345678" })[0].filas[0].valor).toBe("+52 1 55 1234 5678");
    expect(contactosVoucher({ lang: "es", whatsapp: "abc" })[0].filas[0].valor).toBe(WHATSAPP_DISPLAY);
  });

  it("REQ-11191: el teléfono del operador sale de sus fuentes (asistencia de Tangol, expediente en la config de reservas)", () => {
    expect(telefonoOperador("tangol")).toEqual({ telefono: "+54 9 11 4991-4035", whatsapp: "+54 9 11 6235-9999" });
    expect(telefonoOperador("jordan-experience")).toEqual({ telefono: "+962 798 985 070", whatsapp: null });
    expect(telefonoOperador("freetour")).toBeNull();
    expect(telefonoOperador(null)).toBeNull();
  });

  it("REQ-11191: HTML y texto conservan el orden y llevan enlaces para tocar (wa.me, mailto, tel)", () => {
    const b = contactosVoucher({ lang: "es", operador: "Tangol Tours", telefonoOperador: telefonoOperador("tangol"), puntoEncuentro: null });
    const html = contactosHtml(b);
    expect(html.indexOf('data-contactos="reserva"')).toBeLessThan(html.indexOf('data-contactos="dia-del-tour"'));
    expect(html).toContain("https://wa.me/5215536490320");
    expect(html).toContain(`mailto:${CORREO_TRAVEL_PUZZLE}`);
    expect(html).toContain("tel:+5491149914035");
    const text = contactosTexto(b);
    expect(text[0]).toBe("Para tu reserva (cambios, cancelación, dudas)");
    expect(text).toContain(`- Correo de Travel Puzzle: ${CORREO_TRAVEL_PUZZLE}`);
  });

  it("REQ-10622: «Para tu reserva» trae la fila de emergencias 24 h por Mila, con el enlace a su WhatsApp (es/en)", () => {
    const es = contactosVoucher({ lang: "es" });
    expect(contactosTexto(es)).toContain("- Emergencias durante el viaje (24 h): escríbele a Mila por este WhatsApp; ella contacta al operador");
    expect(es[0].filas[2].href).toBe("https://wa.me/5215536490320");
    const en = contactosVoucher({ lang: "en", whatsapp: "5215512345678" });
    expect(contactosTexto(en)).toContain("- Emergencies during your trip (24 h): message Mila on this WhatsApp; she contacts the operator");
    expect(en[0].filas[2].href).toBe("https://wa.me/5215512345678");
    expect(contactosHtml(en)).toContain("Emergencies during your trip (24 h):");
  });

  it("REQ-10622: el bloque del día del tour cierra, debajo del teléfono, con «Si el operador no responde, escríbele a Mila.» (es/en)", () => {
    const es = contactosVoucher({ lang: "es", operador: "Tangol Tours", telefonoOperador: telefonoOperador("tangol"), puntoEncuentro: null });
    const t = contactosTexto(es);
    expect(t[t.length - 1]).toBe("- Si el operador no responde, escríbele a Mila.");
    expect(t.indexOf("- Si el operador no responde, escríbele a Mila.")).toBeGreaterThan(t.findIndex((l) => l.includes("+54 9 11 4991-4035")));
    const en = contactosTexto(contactosVoucher({ lang: "en", operador: "Tangol Tours", telefonoOperador: telefonoOperador("tangol") }));
    expect(en[en.length - 1]).toBe("- If the operator doesn't answer, message Mila.");
    const html = contactosHtml(es);
    const dia = html.slice(html.indexOf('data-contactos="dia-del-tour"'));
    expect(dia).toContain("Si el operador no responde, escríbele a Mila.");
    expect(dia).toContain("https://wa.me/5215536490320");
    // sin teléfono del operador no hay bloque del día ni esa línea; la fila de emergencias sigue en «Para tu reserva»
    const sin = contactosTexto(contactosVoucher({ lang: "es", telefonoOperador: null })).join("\n");
    expect(sin).not.toContain("Si el operador no responde");
    expect(sin).toContain("Emergencias durante el viaje (24 h)");
  });

  it("REQ-11133: el operador se nombra con el literal del dictamen, en español e inglés; sin nombre no sale", () => {
    expect(lineaOperador("Tangol Tours", "es")).toBe("Servicio operado en destino por: Tangol Tours");
    expect(lineaOperador("Tangol Tours", "en")).toBe("Service operated locally by: Tangol Tours");
    expect(lineaOperador("  ", "es")).toBeNull();
    expect(filaOperador("Tangol Tours", "es")).toEqual([["Servicio operado en destino por", "Tangol Tours"]]);
    expect(filaOperador(null, "es")).toEqual([]);
  });

  it("REQ-10794: el operador de la reserva sale del tour del proveedor o de la agencia del viaje; sin fuente, null", () => {
    expect(operadorDeFuentes({ tour: " Tangol Tours ", agencia: "Otra" })).toBe("Tangol Tours");
    expect(operadorDeFuentes({ tour: null, agencia: "Exotic Escapes" })).toBe("Exotic Escapes");
    expect(operadorDeFuentes({ tour: "  ", agencia: null })).toBeNull();
    expect(operadorDeFuentes({})).toBeNull();
  });
});
