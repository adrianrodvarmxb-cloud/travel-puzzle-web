import { describe, expect, it } from "vitest";
import { avisoDatosEnviados, campoConCasillaSensible, correoDatos, faltantesParaViajero, porViajero, validarDatos } from "./datos-operador";
import { datosCopy } from "./datos-copy";
import { CONFIG_RESERVA_INICIAL } from "./config-inicial";

const fc = CONFIG_RESERVA_INICIAL.find((c) => c.proveedorId === "fantastica-china")!;

describe("REQ-11667: datos del viajero para el operador", () => {
  it("REQ-11667: a Fantástica China le faltan pasaporte, vuelos, dieta y necesidades (la compra solo trae nombres y fechas)", () => {
    expect(faltantesParaViajero(fc.datosObligatorios, { estado: "enviada", detalle: {} })).toEqual(["pasaporte", "vuelos", "dieta", "necesidades"]);
  });

  it("REQ-11667: ya enviados, cancelada, esperando el «sí» o vencida → no se piden", () => {
    expect(faltantesParaViajero(fc.datosObligatorios, { estado: "confirmada", detalle: { datosEnviadosAt: "2026-12-19T00:00:00Z" } })).toEqual([]);
    expect(faltantesParaViajero(fc.datosObligatorios, { estado: "enviada", detalle: { canceladaPorCliente: "x" } })).toEqual([]);
    expect(faltantesParaViajero(fc.datosObligatorios, { estado: "pendiente_aprobacion", detalle: {} })).toEqual([]);
    expect(faltantesParaViajero(fc.datosObligatorios, { estado: "vencida", detalle: {} })).toEqual([]);
  });

  it("REQ-11667: cada dato que falta es obligatorio y con tope de largo", () => {
    expect(validarDatos(["habitaciones", "vuelos"], { consiento: "si", habitaciones: "1 doble", vuelos: "" })).toEqual({ ok: false, campo: "vuelos" });
    expect(validarDatos(["habitaciones"], { consiento: "si", habitaciones: "x".repeat(601) })).toEqual({ ok: false, campo: "habitaciones" });
    expect(validarDatos(["vuelos"], { consiento: "si", vuelos: " AM98\u0007 ", otro: "ignorado" })).toEqual({ ok: true, datos: { vuelos: "AM98" } });
    expect(validarDatos(["vuelos"], { vuelos: "AM98" })).toEqual({ ok: false, campo: "consentimiento" }); // sin consentimiento expreso, nada
  });

  it("REQ-11667: el correo responde en el hilo con el saludo del operador, sus copias y los datos tal cual", () => {
    const c = correoDatos({ proveedorId: "fantastica-china", saludo: fc.saludo, trato: "usted", para: ["operacion03@fantasticachina.com"], cc: fc.copiasReservas,
      folio: "TP-SOL-1", viaje: "China clásica", idioma: "es", messageId: "<m1@tp>", datos: { pasaporte: "Ana Pérez G1234567", vuelos: "AM98 MEX-PEK 10 mar 23:55", dieta: "Ninguna", necesidades: "Ninguna" } })!;
    expect(c.inReplyTo).toBe("<m1@tp>");
    expect(c.text).toMatch(/Estimado Zhou Fan/);
    expect(c.text).toContain("Pasaportes: Ana Pérez G1234567");
    expect(c.text).toContain("Vuelos: AM98 MEX-PEK 10 mar 23:55");
    expect(c.cc).toEqual(expect.arrayContaining(fc.copiasReservas));
    expect(c.idempotencyKey).toBe("reserva-TP-SOL-1-datos");
  });

  it("REQ-11667: el aviso al PO no lleva los datos", () => {
    const a = avisoDatosEnviados({ folio: "TP-SOL-1", proveedor: "Fantástica China", viaje: "China" }, ["pasaporte", "vuelos"]);
    expect(a.texto).toMatch(/pasaportes, vuelos/);
    expect(a.texto).toMatch(/No se guardaron/);
  });

  it("REQ-10793: dieta o necesidades sin la casilla expresa (§E) → no sale nada; con ella, sí; sin datos sensibles no se pide", () => {
    const form = { consiento: "si", vuelos: "AM98", dieta: "Alergia a nueces", necesidades: "Silla de ruedas" };
    expect(validarDatos(["vuelos", "dieta", "necesidades"], form)).toEqual({ ok: false, campo: "consentimiento" });
    expect(validarDatos(["vuelos", "dieta", "necesidades"], { ...form, consiento_sensibles: "si" }).ok).toBe(true);
    expect(validarDatos(["vuelos"], form)).toEqual({ ok: true, datos: { vuelos: "AM98" } });
    expect(campoConCasillaSensible(["pasaporte", "vuelos", "dieta", "necesidades"])).toBe("necesidades");
    expect(campoConCasillaSensible(["pasaporte"])).toBeNull();
  });

  it("REQ-10793: la casilla lleva el texto literal del dictamen y existe en los 6 idiomas", () => {
    expect(datosCopy("es").permisoSensibles).toBe("Consiento expresamente que Travel Puzzle trate y transfiera al operador turístico responsable los datos sobre alergias, condiciones médicas, movilidad o necesidades especiales que aquí proporciono, exclusivamente para gestionar las adecuaciones solicitadas en mi servicio.");
    expect(new Set((["es", "en", "pt", "fr", "it", "de"] as const).map((l) => datosCopy(l).permisoSensibles)).size).toBe(6);
  });
});

describe("REQ-11770: nombre y documento por cada viajero", () => {
  const uno = (i: number, extra: Record<string, string> = {}) => ({ [`pasaporte_${i}_nombre`]: `Viajero ${i}`, [`pasaporte_${i}_numero`]: `G000000${i}`, [`pasaporte_${i}_nacionalidad`]: "Mexicana", [`pasaporte_${i}_vence`]: "2031-05-01", ...extra });

  it("REQ-11770: con 2 viajeros exige los dos, con nombre, número, nacionalidad y vencimiento, y los manda uno por línea", () => {
    expect(validarDatos(["pasaporte"], { consiento: "si", ...uno(1) }, { viajeros: 2 })).toEqual({ ok: false, campo: "pasaporte" });
    expect(validarDatos(["pasaporte"], { consiento: "si", ...uno(1), ...uno(2) }, { viajeros: 2 })).toEqual({ ok: true,
      datos: { pasaporte: "\n1. Viajero 1 · G0000001 · Mexicana · vence 2031-05-01\n2. Viajero 2 · G0000002 · Mexicana · vence 2031-05-01" } });
    expect(validarDatos(["pasaporte"], { consiento: "si", ...uno(1) }, { viajeros: 1, idioma: "en" })).toEqual({ ok: true, datos: { pasaporte: "\n1. Viajero 1 · G0000001 · Mexicana · expires 2031-05-01" } });
  });

  it("REQ-11770: con «documento» (Destino Colombia) pide nombre y documento; una fecha mal escrita o un salto de línea no pasan", () => {
    expect(validarDatos(["documento"], { consiento: "si", documento_1_nombre: "Ana\nPérez", documento_1_numero: "INE 123" }, { viajeros: 1 })).toEqual({ ok: true, datos: { documento: "\n1. Ana Pérez · INE 123" } });
    expect(validarDatos(["pasaporte"], { consiento: "si", ...uno(1, { pasaporte_1_vence: "mañana" }) }, { viajeros: 1 })).toEqual({ ok: false, campo: "pasaporte" });
    expect(validarDatos(["pasaporte"], { consiento: "si", ...uno(1, { pasaporte_1_nombre: "x".repeat(101) }) }, { viajeros: 1 })).toEqual({ ok: false, campo: "pasaporte" });
  });

  it("REQ-11770: solo Big Bus y Extime (no piden documento) se quedan con los datos del titular", () => {
    for (const c of CONFIG_RESERVA_INICIAL.filter((x) => ["big-bus-tours", "extime-travel"].includes(x.proveedorId))) {
      expect(c.datosObligatorios.filter(porViajero)).toEqual([]);
    }
  });
});
