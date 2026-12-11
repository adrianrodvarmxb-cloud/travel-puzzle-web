import { describe, expect, it } from "vitest";
import { armarRecordatorio, avisoEscalar } from "./avisos";

const base = { para: ["sales2@jordanexperience.com"], cc: ["sales4@jordanexperience.com"], folio: "TP-SOL-1", viaje: "Petra 2 días", idioma: "en" as const,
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
  it("REQ-11265: el aviso de escalar lleva el contacto del expediente", () => {
    expect(avisoEscalar({ folio: "TP-SOL-1", proveedor: "Jordan", viaje: "Petra" }, { corteAt: "2026-12-13T12:00:00.000Z", contacto: "" }).texto).toContain("sin contacto en el expediente");
  });
});
