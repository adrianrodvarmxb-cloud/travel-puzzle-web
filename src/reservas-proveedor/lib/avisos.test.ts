import { describe, expect, it } from "vitest";
import { firmaSeguimiento } from "@/proveedores/lib/metodo-seguimiento";
import { armarRecordatorio, avisoEscalar } from "./avisos";

const base = { proveedorId: "jordan-experience", para: ["sales2@jordanexperience.com"], cc: ["sales4@jordanexperience.com"], folio: "TP-SOL-1", viaje: "Petra 2 días", idioma: "en" as const,
  zonaHoraria: "Asia/Amman", corteAt: "2026-12-13T12:00:00.000Z", numero: 2, escalar: true, messageId: "<m1@resend.dev>" };

describe("recordatorio y escalamiento (REQ-11265)", () => {
  it("REQ-11265: el recordatorio va en el mismo hilo, con copia, sin enlaces nuevos y con llave de idempotencia por número", () => {
    const c = armarRecordatorio(base)!;
    expect(c.subject).toBe("Re: [TP-SOL-1] Reminder · Petra 2 días");
    expect(c.inReplyTo).toBe("<m1@resend.dev>");
    expect(c.cc).toContain("sales4@jordanexperience.com");
    expect(c.text).toContain("Final reminder");
    expect(c.text).toContain("2026-12-13 15:00 (Asia/Amman)");
    expect(c.text).not.toContain("/api/reservas-proveedor/");
    expect(c.idempotencyKey).toBe("reserva-TP-SOL-1-recordatorio-2");
  });
  it("REQ-11265: si el texto trae montos, no sale", () => {
    expect(armarRecordatorio({ ...base, viaje: "Petra $500 USD" })).toBeNull();
  });
  it("REQ-11290: el recordatorio lleva el saludo, el trato y la firma del método; no sale si revisarSeguimiento marca algo", () => {
    const en = armarRecordatorio(base)!;
    expect(en.text.startsWith("Dear Reservations Team,\n\nFinal reminder: we are still waiting")).toBe(true);
    expect(en.text.endsWith(firmaSeguimiento("jordan-experience", "en"))).toBe(true);
    const priya = armarRecordatorio({ ...base, proveedorId: "exotic-escapes", idioma: "es", saludo: "Estimada Priya:", escalar: false })!;
    expect(priya.text.startsWith("Estimada Priya:\n\nSeguimos esperando su respuesta")).toBe(true);
    expect(priya.text).toContain("Mila Sinclair-Moorhead"); // REQ-11470 (INC-039)
    expect(priya.text).not.toContain("Adrián Rodvar");
    const tu = armarRecordatorio({ ...base, idioma: "es", saludo: "Hola Hernán:", trato: "tu", escalar: false })!;
    expect(tu.text).toContain("Hola Hernán:\n\nSeguimos esperando tu respuesta");
    expect(tu.text).toContain("Te pedimos responder");
    expect(armarRecordatorio({ ...base, viaje: "Petra (versión final)" })).toBeNull();
  });
  it("REQ-11265: el aviso de escalar lleva el contacto del expediente", () => {
    expect(avisoEscalar({ folio: "TP-SOL-1", proveedor: "Jordan", viaje: "Petra" }, { corteAt: "2026-12-13T12:00:00.000Z", contacto: "" }).texto).toContain("sin contacto en el expediente");
  });
});
