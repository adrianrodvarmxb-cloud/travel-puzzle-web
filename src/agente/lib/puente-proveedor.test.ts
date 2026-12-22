import { describe, it, expect } from "vitest";
import { ventanaPuente, contactoProveedor, decidirContacto, salidaYFin, PUENTE_PROVEEDOR_ON } from "./puente-proveedor";

const cfg = [
  { proveedorId: "jordan", correoReservas: "reservas@jordan.example", emergencia: { telefono: "+962 798 985 070" } },
  { proveedorId: "sin-tel", correoReservas: "ops@sintel.example", emergencia: null },
];

describe("REQ-3432 REQ-10864: chat puente con el proveedor (sitio)", () => {
  it("REQ-10864: G1 · ventana de 24 h antes de la salida a 6 h después del fin", () => {
    const salida = new Date("2026-12-20T15:00:00Z"), fin = new Date("2026-12-20T18:00:00Z");
    expect(ventanaPuente(salida, fin, new Date("2026-12-19T14:59:00Z"))).toBe(false);
    expect(ventanaPuente(salida, fin, new Date("2026-12-19T15:00:00Z"))).toBe(true);
    expect(ventanaPuente(salida, fin, new Date("2026-12-21T00:00:00Z"))).toBe(true);
    expect(ventanaPuente(salida, fin, new Date("2026-12-21T00:01:00Z"))).toBe(false);
    // sin fin conocido: el fin es la salida
    expect(ventanaPuente(salida, null, new Date("2026-12-20T21:00:00Z"))).toBe(true);
    expect(ventanaPuente(salida, null, new Date("2026-12-20T21:01:00Z"))).toBe(false);
  });
  it("REQ-10864: G2 · WhatsApp del alta del proveedor; G3 · sin WhatsApp, su correo operativo; sin nada, null", () => {
    expect(contactoProveedor({ proveedorId: "jordan" }, { config: cfg })).toEqual({ canal: "whatsapp", telefono: "+962798985070" });
    expect(contactoProveedor({ proveedorId: "sin-tel" }, { config: cfg })).toEqual({ canal: "correo", correo: "ops@sintel.example" });
    expect(contactoProveedor({ proveedorId: "otro" }, { config: cfg })).toBeNull();
  });
  it("REQ-10864: FREETOUR usa providerPhone del tour solo con su permiso escrito", () => {
    expect(contactoProveedor({ proveedorId: "freetour", providerPhone: "+34 600 11 22 33" }, { config: cfg })).toBeNull();
    expect(contactoProveedor({ proveedorId: "freetour", providerPhone: "+34 600 11 22 33" }, { config: cfg, permisoFreetour: true })).toEqual({ canal: "whatsapp", telefono: "+34600112233" });
    expect(contactoProveedor({ proveedorId: "freetour", providerPhone: "12" }, { config: cfg, permisoFreetour: true })).toBeNull();
  });
  it("REQ-10864: decidirContacto · apagado, no pagada, fuera de ventana y dentro (sin teléfono del cliente)", () => {
    const base = { status: "paid", salida: new Date("2026-12-20T15:00:00Z"), fin: null, proveedorId: "jordan" };
    const ahora = new Date("2026-12-20T10:00:00Z");
    expect(decidirContacto(base, ahora, { config: cfg, encendido: false })).toEqual({ ok: false, motivo: "apagado" });
    const on = { config: cfg, encendido: true };
    expect(decidirContacto({ ...base, status: "held" }, ahora, on)).toEqual({ ok: false, motivo: "no_confirmada" });
    expect(decidirContacto(base, new Date("2026-12-18T10:00:00Z"), on)).toEqual({ ok: false, motivo: "fuera_de_ventana" });
    expect(decidirContacto({ ...base, proveedorId: "otro" }, ahora, on)).toEqual({ ok: false, motivo: "sin_contacto" });
    expect(decidirContacto(base, ahora, on)).toEqual({ ok: true, contacto: { canal: "whatsapp", telefono: "+962798985070" }, fin: Date.parse("2026-12-20T15:00:00Z"), hasta: Date.parse("2026-12-20T21:00:00Z") });
  });
  it("REQ-10864: salida y fin en UTC con la zona del destino; sin hora, el día completo", () => {
    expect(salidaYFin({ fecha: "2026-12-20", hora: "08:00", zona: "America/Mexico_City", duracionMin: 120 })).toEqual({ salida: new Date("2026-12-20T14:00:00Z"), fin: new Date("2026-12-20T16:00:00Z") });
    expect(salidaYFin({ fecha: "2026-12-20", hora: "10:00", fechaFin: "2026-12-23", zona: "Europe/Madrid" })).toEqual({ salida: new Date("2026-12-20T09:00:00Z"), fin: new Date("2026-12-23T23:59:00Z") });
    expect(salidaYFin({ fecha: "2026-12-20", hora: null, zona: null })).toEqual({ salida: new Date("2026-12-20T00:00:00Z"), fin: new Date("2026-12-20T23:59:00Z") });
    expect(salidaYFin({ fecha: "x", zona: null })).toBeNull();
  });
  it("REQ-11790: el puente del sitio está encendido (reemplaza «nace apagado» de REQ-10864)", () => {
    expect(PUENTE_PROVEEDOR_ON).toBe(true);
  });
  it("REQ-11790: Tangol y Extime tienen a dónde reenviar (WhatsApp de su expediente)", () => {
    expect(contactoProveedor({ proveedorId: "tangol" })).toEqual({ canal: "whatsapp", telefono: "+5491162359999" });
    expect(contactoProveedor({ proveedorId: "extime-travel" })).toEqual({ canal: "whatsapp", telefono: "+33614964281" });
  });
  it("REQ-11790: cada mensaje al operador avisa que se guarda 90 días (§O.1)", () => {
    for (const [lang, re] of [["es", /hasta 90 días/], ["en", /up to 90 days/]] as const) expect(correoPuente({ folio: "TP-1", nombre: "Ana", texto: "Hola", lang }).text).toMatch(re);
  });
});

import { correoPuente } from "./puente-proveedor";
describe("REQ-10864: G3 · correo al proveedor sin WhatsApp", () => {
  it("REQ-10864: asunto con folio, nombre del viajero y su mensaje sin teléfonos (es/en)", () => {
    const es = correoPuente({ folio: "TP-ABC", nombre: "Ana", texto: "Llego tarde, mi cel +52 55 1234 5678", lang: "es" });
    expect(es.subject).toBe("Travel Puzzle · Mensaje de su viajero, reserva TP-ABC");
    expect(es.text).toContain("Ana");
    expect(es.text).toContain("Llego tarde");
    expect(es.text).not.toMatch(/1234\s?5678/);
    expect(es.text).toMatch(/responda a este correo/i);
    const en = correoPuente({ folio: "TP-ABC", nombre: "Ana", texto: "Running late", lang: "en" });
    expect(en.subject).toBe("Travel Puzzle · Message from your traveler, booking TP-ABC");
    expect(en.text).toMatch(/reply to this email/i);
  });
});
