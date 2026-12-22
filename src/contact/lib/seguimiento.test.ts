import { describe, expect, it } from "vitest";
import {
  CONSERVAR_DIAS, RECORDATORIO_CONTACTO_ON, RECORDATORIO_HORAS, codigoLead, codigoValido, corteBorrado, etiquetaLead,
  horaCDMX, leerEtiquetaLead, tocaRecordatorio,
} from "./seguimiento";
import { etiquetaOculta, leerCodigoLectura, leerEtiquetaOculta } from "@/cart/lib/mila";

const COD = "0123456789abcdef0123456789abcdef";
const fila = (createdAt: string, extra: Partial<{ inicioAt: string | null; recordatorioAt: string | null }> = {}) =>
  ({ id: COD, createdAt, inicioAt: null, recordatorioAt: null, ...extra });
// 22-12-2026 17:00 UTC = 11:00 en la Ciudad de México (UTC-6).
const NOW = new Date("2026-12-22T17:00:00Z");

describe("REQ-11690: código oculto del lead", () => {
  it("REQ-11690: 16 bytes al azar dan 32 cifras hexadecimales; otro largo es error", () => {
    expect(codigoLead(new Uint8Array(16).fill(255))).toBe("f".repeat(32));
    expect(() => codigoLead(new Uint8Array(8))).toThrow();
  });

  it("REQ-11690: la etiqueta es invisible (solo caracteres de ancho cero) y se lee de vuelta", () => {
    const e = etiquetaLead(COD);
    expect(e).toMatch(/^[\u2060\u200b\u200c]+$/);
    expect(e.startsWith("\u2060\u2060\u2060")).toBe(true);
    expect(leerEtiquetaLead(`Hola Mila, les escribí en el sitio: quiero armar un viaje.${e}`)).toBe(COD);
  });

  it("REQ-11690: no se confunde con el código del carrito (dos marcas) ni el carrito con el lead", () => {
    const carrito = etiquetaOculta("a".repeat(48));
    expect(leerEtiquetaLead(`Hola${carrito}`)).toBeNull();
    // El lector del carrito ve 32 cifras, no 48: no lo toma como carrito.
    expect(leerCodigoLectura(leerEtiquetaOculta(`Hola${etiquetaLead(COD)}`))).toBeNull();
  });

  it("REQ-11692: solo acepta 32 cifras hexadecimales", () => {
    expect(codigoValido(COD.toUpperCase())).toBe(COD);
    for (const v of ["", "x".repeat(32), COD + "0", null, 5]) expect(codigoValido(v)).toBeNull();
    expect(etiquetaLead("no-es-codigo")).toBe("");
  });

  it("REQ-11690: la fila se borra a los 30 días", () => {
    expect(CONSERVAR_DIAS).toBe(30);
    expect(corteBorrado(NOW)).toBe("2026-11-22T17:00:00.000Z");
  });
});

describe("REQ-11691: el único recordatorio a las 48 h", () => {
  it("REQ-11691: nace apagado (encenderlo manda correos a clientes: OK visual del PO, REQ-11693)", () => {
    expect(RECORDATORIO_CONTACTO_ON).toBe(false);
    expect(RECORDATORIO_HORAS).toBe(48);
  });

  it("REQ-11691: a las 47 h no toca y a las 48 h sí", () => {
    expect(tocaRecordatorio(fila("2026-12-20T18:00:00Z"), NOW)).toBe(false);
    expect(tocaRecordatorio(fila("2026-12-20T17:00:00Z"), NOW)).toBe(true);
  });

  it("REQ-11691: quien ya abrió el WhatsApp no lo recibe, y nunca sale un segundo", () => {
    expect(tocaRecordatorio(fila("2026-12-20T10:00:00Z", { inicioAt: "2026-12-20T11:00:00Z" }), NOW)).toBe(false);
    expect(tocaRecordatorio(fila("2026-12-20T10:00:00Z", { recordatorioAt: "2026-12-22T15:00:00Z" }), NOW)).toBe(false);
  });

  it("REQ-11691: de noche espera a las 9:00 de la Ciudad de México y deja de salir a las 20:00", () => {
    const f = fila("2026-12-19T04:00:00Z"); // 48 h se cumplen el 21-12 a las 4:00 UTC (22:00 del 20 en CDMX)
    expect(horaCDMX(new Date("2026-12-21T04:00:00Z"))).toBe(22);
    expect(tocaRecordatorio(f, new Date("2026-12-21T04:00:00Z"))).toBe(false);
    expect(tocaRecordatorio(f, new Date("2026-12-21T14:59:00Z"))).toBe(false); // 8:59
    expect(tocaRecordatorio(f, new Date("2026-12-21T15:00:00Z"))).toBe(true); // 9:00
    expect(tocaRecordatorio(f, new Date("2026-12-22T01:59:00Z"))).toBe(true); // 19:59
    expect(tocaRecordatorio(f, new Date("2026-12-22T02:00:00Z"))).toBe(false); // 20:00
  });

  it("REQ-11691: después de 5 días ya no sale (llegaría fuera de lugar)", () => {
    expect(tocaRecordatorio(fila("2026-12-17T16:59:00Z"), NOW)).toBe(false);
    expect(tocaRecordatorio(fila("2026-12-17T17:01:00Z"), NOW)).toBe(true);
  });
});
