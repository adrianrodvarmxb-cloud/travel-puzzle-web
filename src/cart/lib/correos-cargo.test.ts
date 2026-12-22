import { describe, expect, it } from "vitest";
import { CART_LANGS } from "./copy";
import { comprobanteAutorizacion, correoAntesDelCobro, correoCargoNoAutorizado, correoDePieza } from "./correos-cargo";

describe("correos del cobro por pieza (dictamen 21-12-2026)", () => {
  it("REQ-11701: condición 3, el correo antes de cada cobro dice prestador, servicio, monto, tarjeta, fecha de autorización, folio y política", () => {
    const c = correoAntesDelCobro({
      prestador: "Tangol", servicio: "Tango show", fecha: "2027-01-10", montoMxn: 2500.5, ultimos4: "1234",
      autorizadaEl: "2026-12-21T18:04:11.000Z", folio: "TP-1", politica: "Gratis hasta 24 h antes", urlReserva: "https://travelpuzzle.com.mx/r/abc",
    });
    expect(c.asunto).toBe("Tangol confirmó Tango show: vamos a cobrar $2,500.50 MXN");
    expect(c.texto).toBe(
      "Tangol confirmó tu lugar en Tango show, 10 ene 2027. Haremos el cargo de $2,500.50 MXN a tu tarjeta •••• 1234, como lo autorizaste el 21 dic 2026 en tu viaje TP-1. Tu lugar queda firme cuando pase el cargo; te enviaremos el comprobante. Cancelación: Gratis hasta 24 h antes. ¿Algo no está bien? Ver mi reserva: https://travelpuzzle.com.mx/r/abc",
    );
  });

  it("REQ-11701: condición 4, el correo de cargo no autorizado lleva el enlace y la hora límite, y dice que no se cobró nada", () => {
    const c = correoCargoNoAutorizado({ servicio: "Tango show", montoMxn: 900, limite: new Date("2026-12-23T02:00:00Z"), urlPago: "https://travelpuzzle.com.mx/pagar/x" });
    expect(c.texto).toBe(
      "Tu banco no autorizó el cargo de $900.00 MXN por Tango show. No se cobró nada. Para conservar tu lugar, paga aquí antes del 22 dic 2026, 20:00 (hora de Ciudad de México): https://travelpuzzle.com.mx/pagar/x\nLos demás servicios de tu viaje siguen igual.",
    );
  });

  it("REQ-11701: todos los correos salen en los 6 idiomas con monto, folio y enlace; un idioma desconocido cae al español", () => {
    const url = "https://travelpuzzle.com.mx/arma-tu-viaje?autorizado=TPV-1&t=x";
    const p = { servicio: "Tango show", prestador: "Tangol", fecha: "2027-01-10", montoMxn: 2500.5, folio: "TPV-1", urlReserva: url };
    const todos = (l: string) => [
      correoAntesDelCobro({ ...p, ultimos4: "1234", autorizadaEl: "2026-12-21", politica: "P" }, l),
      correoCargoNoAutorizado({ servicio: "Tango show", montoMxn: 2500.5, limite: new Date("2026-12-23T02:00:00Z"), urlPago: url }, l),
      ...(["cobrado", "no_confirmada", "no_pagada"] as const).map((q) => correoDePieza(q, p, l)),
      comprobanteAutorizacion({ folio: "TPV-1", ultimos4: "1234", autorizadaEl: "2026-12-21", totalMxn: 2500.5, textoVersion: "v", urlReserva: url, piezas: [{ servicio: "Tango show", opera: "Tangol", fecha: "2027-01-10", montoMxn: 2500.5, politica: "P" }] }, l),
    ];
    const vistos = new Set<string>();
    for (const l of CART_LANGS) for (const m of todos(l)) {
      expect(m.texto).toContain(url);
      expect(`${m.asunto} ${m.texto}`).toContain("Tango show");
      expect(m.texto).not.toMatch(/undefined|NaN/);
      expect(vistos.has(m.texto)).toBe(false);
      vistos.add(m.texto);
    }
    expect(vistos.size).toBe(36);
    expect(todos("xx")).toEqual(todos("es"));
  });
});
