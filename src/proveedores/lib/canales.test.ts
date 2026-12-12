// REQ-11302: canales autorizados por proceso según el convenio firmado o, mientras se firma, lo acordado en el hilo de
// correo, y los T&C de cancelación y cambios. Expedientes INVENTADOS (proveedores, personas y correos ficticios).
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { parsearExpediente } from "./expediente";
import { SIN_CANALES, SIN_EXPEDIENTE_LEIDO, canalAutorizado, procesoDeTipo, textoCanal } from "./canales";

const FIRMADO = parsearExpediente(readFileSync("tests/fixtures/proveedores/expediente-canales-firmado.md", "utf8"));
const NEGOCIACION = parsearExpediente(readFileSync("tests/fixtures/proveedores/expediente-canales-negociacion.md", "utf8"));
const INTERNO = "claulet@travelpuzzle.com.mx";

describe("REQ-11302: lo que el expediente dice del convenio, los canales y los T&C", () => {
  it("REQ-11302: convenio firmado por ambas partes, con versión y fecha de entrada en vigor", () => {
    expect(FIRMADO.convenio).toEqual({ estado: "firmado", version: "v3.1", fecha: "4 dic 2026" });
  });
  it("REQ-11302: en negociación, con la última versión enviada", () => {
    expect(NEGOCIACION.convenio).toEqual({ estado: "negociacion", version: "v4" });
  });
  it("REQ-11302: canales por proceso desde los contactos por función (el correo de reservas distinto del comercial)", () => {
    expect(FIRMADO.origenCanales).toBe("contactos");
    expect(FIRMADO.canales).toEqual({
      seguimiento: ["marta@rutas-inventadas.example"],
      reservas: ["reservas@rutas-inventadas.example"],
      cambios: ["reservas@rutas-inventadas.example"],
      pagos: ["pagos@rutas-inventadas.example"],
    });
    expect(FIRMADO.conocidos).toContain("grupos@rutas-inventadas.example");
  });
  it("REQ-11302: «Sustituye a … como contacto de reservas» quita al anterior solo de reservas", () => {
    expect(NEGOCIACION.canales.reservas).toEqual(["operacion@paseos-imaginarios.example"]);
    expect(NEGOCIACION.canales.seguimiento).toEqual(["lia@paseos-imaginarios.example", "juan@paseos-imaginarios.example"]);
    expect(NEGOCIACION.canales.cambios).toEqual(["lia@paseos-imaginarios.example"]);
  });
  it("REQ-11302: T&C de cancelación y cambios (sección 4 o renglones «Cancelaciones: …») y lo que dejan solo al portal o API", () => {
    expect(FIRMADO.tyc).toBe("Gratis hasta 48 horas antes del servicio; después, 100 %. Cambios de fecha sin cargo una vez, según disponibilidad.");
    expect(FIRMADO.soloPortalOApi).toEqual([]);
    expect(NEGOCIACION.tyc).toBe("Cancelaciones: solo por el portal o por API (no por correo ni teléfono).");
    expect(NEGOCIACION.soloPortalOApi).toEqual(["cambios"]);
  });
  it("REQ-11302: un bloque «Canales autorizados» explícito manda sobre los contactos", () => {
    const e = parsearExpediente(`# Expediente de proveedor — X\n\nEstado del convenio: firmado v2 (1 dic 2026)\n\n## 2. Contactos por función\n\n- Comercial: Ana, ana@x.example\n\n### Canales autorizados\n\n- Reservas: res@x.example (convenio v2, cláusula 3)\n\n## 3. Cómo se reserva\n\n- Por correo.\n`);
    expect(e.origenCanales).toBe("explicito");
    expect(e.canales).toEqual({ seguimiento: [], reservas: ["res@x.example"], cambios: [], pagos: [] });
    expect(e.convenio).toEqual({ estado: "firmado", version: "v2", fecha: "1 dic 2026" });
  });
  it("REQ-11302: «firmado» de una sola parte no es convenio firmado", () => {
    const e = parsearExpediente("# E\n\n## 8. Legal\n\n- Acuerdo v2 recibido firmado por ellos; falta nuestra firma.\n- El acuerdo no está firmado por ambas partes.\n");
    expect(e.convenio).toEqual({ estado: "negociacion", version: "v2" });
  });
});

describe("REQ-11302: canalAutorizado", () => {
  it("REQ-11302: convenio firmado: reservas solo al correo de reservas, no al comercial", () => {
    expect(canalAutorizado({ expediente: FIRMADO, proceso: "reservas", para: ["Reservas <reservas@rutas-inventadas.example>"], cc: [INTERNO, "grupos@rutas-inventadas.example"] }))
      .toEqual({ ok: true, base: "convenio v3.1 firmado", tyc: FIRMADO.tyc });
    expect(canalAutorizado({ expediente: FIRMADO, proceso: "reservas", para: ["marta@rutas-inventadas.example"], cc: [INTERNO] })).toEqual({
      ok: false, base: "convenio v3.1 firmado", tyc: FIRMADO.tyc,
      bloqueos: ["marta@rutas-inventadas.example no es canal autorizado para reservas según convenio v3.1 firmado"],
    });
    expect(canalAutorizado({ expediente: FIRMADO, proceso: "seguimiento", para: ["marta@rutas-inventadas.example"] }).ok).toBe(true);
  });
  it("REQ-11302: una copia que el expediente no nombra también bloquea", () => {
    const r = canalAutorizado({ expediente: FIRMADO, proceso: "seguimiento", para: ["marta@rutas-inventadas.example"], cc: ["otro@desconocido.example"] });
    expect(r).toMatchObject({ ok: false, bloqueos: ["otro@desconocido.example no es canal autorizado para seguimiento según convenio v3.1 firmado (va en copia)"] });
  });
  it("REQ-11302: en negociación vale lo acordado en el hilo de correo", () => {
    expect(canalAutorizado({ expediente: NEGOCIACION, proceso: "reservas", para: ["operacion@paseos-imaginarios.example"], cc: ["lia@paseos-imaginarios.example"] }))
      .toMatchObject({ ok: true, base: "hilo de correo" });
    expect(canalAutorizado({ expediente: NEGOCIACION, proceso: "reservas", para: ["lia@paseos-imaginarios.example"] }))
      .toMatchObject({ ok: false, bloqueos: ["lia@paseos-imaginarios.example no es canal autorizado para reservas según hilo de correo"] });
  });
  it("REQ-11302: si sus T&C dejan las cancelaciones al portal o API, ningún correo es canal para cambios", () => {
    expect(canalAutorizado({ expediente: NEGOCIACION, proceso: "cambios", para: ["lia@paseos-imaginarios.example"] }))
      .toMatchObject({ ok: false, bloqueos: ["lia@paseos-imaginarios.example no es canal autorizado para cambios según hilo de correo (sus T&C piden portal o API)"] });
  });
  it("REQ-11302: sin datos de canales, sin expediente o con R2 caído, bloquea", () => {
    const sinCanales = parsearExpediente("# E\n\n## 2. Contactos\n\n- Reservas y posventa: booking@ (sin dominio)\n");
    for (const expediente of [sinCanales, null, undefined]) expect(canalAutorizado({ expediente, proceso: "seguimiento", para: ["a@b.example"] })).toEqual({ ok: false, bloqueos: [SIN_CANALES] });
    expect(SIN_CANALES).toBe("sin canales autorizados en el expediente; confírmalo antes de enviar");
    expect(canalAutorizado({ expediente: "error", proceso: "reservas", para: ["a@b.example"] })).toEqual({ ok: false, bloqueos: [SIN_EXPEDIENTE_LEIDO] });
  });
  it("REQ-11302: el tipo del borrador da el proceso", () => {
    expect(["recordatorio", "reintento", "reserva", "cancelacion", "pago"].map(procesoDeTipo)).toEqual(["seguimiento", "seguimiento", "reservas", "cambios", "pagos"]);
  });
});

describe("REQ-11302: «Lo que revisé» cita la base y los T&C", () => {
  it("REQ-11302: convenio firmado vN con su fecha y los T&C", () => {
    const t = textoCanal(canalAutorizado({ expediente: FIRMADO, proceso: "reservas", para: ["reservas@rutas-inventadas.example"] }), "reservas", FIRMADO);
    expect(t).toBe(`• Canal para reservas: autorizado según convenio v3.1 firmado (en vigor desde 4 dic 2026).\n  – T&C de cancelación y cambios: ${FIRMADO.tyc}`);
  });
  it("REQ-11302: hilo de correo con la versión en negociación, y el bloqueo", () => {
    const t = textoCanal(canalAutorizado({ expediente: NEGOCIACION, proceso: "reservas", para: ["lia@paseos-imaginarios.example"] }), "reservas", NEGOCIACION);
    expect(t).toContain("• Canal para reservas: NO autorizado según hilo de correo (convenio en negociación, v4): lia@paseos-imaginarios.example no es canal autorizado");
    expect(textoCanal(canalAutorizado({ expediente: null, proceso: "seguimiento", para: ["a@b.example"] }), "seguimiento")).toBe(`• Canal para seguimiento: NO autorizado: ${SIN_CANALES}.`);
  });
});
