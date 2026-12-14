// REQ-11286: recordatorio con fecha por proveedor (puro).
import { describe, expect, it } from "vitest";
import { contextoRecordatorio, decidirRecordatorio, esFecha, textoCancelado, validarRecordatorio } from "./recordatorio";

// Caso real: Fantástica China. Nuestro correo de cierre del 10 dic, 14:05 CDMX; el PO decidió recordar el martes 15 dic
// solo si para entonces no han contestado (fantastica-china.md, «Decisiones del PO», 11 dic 2026).
const fch = { recordarEl: "2026-12-15", ultimoNuestro: "2026-12-10T20:05:00Z" };

describe("REQ-11286: decidir el recordatorio con fecha", () => {
  it("REQ-11286: Fantástica China: el 11 y el 14 dic espera; el 15 dic, sin respuesta, toca el recordatorio", () => {
    expect(decidirRecordatorio(fch, "2026-12-11")).toEqual({ accion: "esperar", dias: 4 });
    expect(decidirRecordatorio(fch, "2026-12-14")).toEqual({ accion: "esperar", dias: 1 });
    expect(decidirRecordatorio(fch, "2026-12-15")).toEqual({ accion: "toca" });
    expect(decidirRecordatorio(fch, "2026-12-16")).toEqual({ accion: "toca" });
  });

  it("REQ-11286: Fantástica China: si contestan antes (o el mismo 15), se cancela solo con motivo «contestó»", () => {
    expect(decidirRecordatorio({ ...fch, ultimoSuyo: "2026-12-12T02:00:00Z" }, "2026-12-15")).toEqual({ accion: "cancelar", motivo: "contestó" });
    expect(decidirRecordatorio({ ...fch, ultimoSuyo: "2026-12-12T02:00:00Z" }, "2026-12-12")).toEqual({ accion: "cancelar", motivo: "contestó" });
  });

  it("REQ-11286: una respuesta suya anterior a nuestro último correo no cancela nada", () => {
    expect(decidirRecordatorio({ ...fch, ultimoSuyo: "2026-12-04T03:00:00Z" }, "2026-12-15")).toEqual({ accion: "toca" });
  });

  it("REQ-11286: con recordarEl vacío (o inválido) no cambia nada: decide el seguimiento de 5 y 10 días", () => {
    expect(decidirRecordatorio({ ultimoNuestro: fch.ultimoNuestro }, "2026-12-15")).toEqual({ accion: "sin_fecha" });
    expect(decidirRecordatorio({ ...fch, recordarEl: null }, "2026-12-15")).toEqual({ accion: "sin_fecha" });
    expect(decidirRecordatorio({ ...fch, recordarEl: "15/12/2026" }, "2026-12-15")).toEqual({ accion: "sin_fecha" });
  });

  it("REQ-11286: una vez que le escribimos en la fecha o después, se da por cumplido (no se repite cada día)", () => {
    expect(decidirRecordatorio({ ...fch, ultimoNuestro: "2026-12-15T11:00:00Z" }, "2026-12-16")).toEqual({ accion: "cumplido" });
  });

  it("REQ-11286: sin correo nuestro no hay nada que recordar", () => {
    expect(decidirRecordatorio({ recordarEl: "2026-12-15" }, "2026-12-15")).toEqual({ accion: "sin_hilo" });
  });
});

describe("REQ-11286: fijar el recordatorio (lo que manda el PO)", () => {
  it("REQ-11286: acepta una fecha AAAA-MM-DD de hoy en adelante con su motivo", () => {
    expect(validarRecordatorio({ recordarEl: "2026-12-15", motivo: "  Si no contestan  el correo de cierre del 10 dic ", hoy: "2026-12-11T18:00:00Z" }))
      .toEqual({ ok: true, recordarEl: "2026-12-15", recordarMotivo: "Si no contestan el correo de cierre del 10 dic" });
  });

  it("REQ-11286: rechaza fechas pasadas, mal escritas o que no existen, y motivos larguísimos", () => {
    expect(validarRecordatorio({ recordarEl: "2026-12-10", hoy: "2026-12-11" }).ok).toBe(false);
    expect(validarRecordatorio({ recordarEl: "15-12-2026", hoy: "2026-12-11" }).ok).toBe(false);
    expect(validarRecordatorio({ recordarEl: "2027-02-30", hoy: "2026-12-11" }).ok).toBe(false);
    expect(validarRecordatorio({ recordarEl: "2026-12-15", motivo: "x".repeat(301), hoy: "2026-12-11" }).ok).toBe(false);
    expect(esFecha("2026-12-15")).toBe(true);
  });

  it("REQ-11286: null quita el recordatorio", () => {
    expect(validarRecordatorio({ recordarEl: null, hoy: "2026-12-11" })).toEqual({ ok: true, recordarEl: null, recordarMotivo: "quitado por el PO" });
  });

  it("REQ-11286: el contexto para el PO y el aviso de cancelación van en español y con las fechas", () => {
    expect(contextoRecordatorio({ recordarEl: "2026-12-15", motivo: "Decisión del PO del 11 dic", ultimoNuestro: fch.ultimoNuestro }))
      .toBe("• Recordatorio con fecha: 2026-12-15, porque no han contestado nuestro correo del 2026-12-10. Motivo: Decisión del PO del 11 dic");
    expect(textoCancelado({ proveedor: "Fantástica China", recordarEl: "2026-12-15" })).toContain("motivo «contestó»");
  });
});
