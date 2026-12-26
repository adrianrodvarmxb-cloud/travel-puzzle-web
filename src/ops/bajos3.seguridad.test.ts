import { describe, expect, it, vi } from "vitest";
import { deLaSolicitud, procesarRespuestaCorreo, type DepsResponder } from "@/reservas-proveedor/responder";
import { atenderCorreoCliente, type CorreoClienteDeps } from "@/contact/correo-cliente";
import { fechaRecibida } from "@/proveedores/entrante";

describe("REQ-12267: bajos del escaneo, correo entrante", () => {
  it("REQ-12267 F47, F49 y F62: solo vale la dirección (o el dominio propio) a la que se le pidió", () => {
    const d = { para: ["reservas@operador.test"], cc: ["ana@gmail.com"] };
    expect(deLaSolicitud("Luis <luis@operador.test>", d)).toBe(true);
    expect(deLaSolicitud("ANA@gmail.com", d)).toBe(true);
    expect(deLaSolicitud("otro@gmail.com", d)).toBe(false);
    expect(deLaSolicitud("x@operador.test.malo.com", d)).toBe(false);
    expect(deLaSolicitud("x@cualquiera.com", {})).toBe(true); // sin direcciones guardadas no hay con qué comparar
  });

  it("REQ-12267 F62: una respuesta de otra dirección no mueve la reserva y el aviso dice de quién llegó", async () => {
    const s = { id: "1", estado: "enviada", ref: "SOL-20270101-AB12", messageId: "<m@x>", detalle: { para: ["reservas@operador.test"] } };
    const cambiar = vi.fn(), avisarPO = vi.fn(async (..._: unknown[]) => {});
    const d = { repo: { porEstado: async () => [s], cambiar }, avisarPO, ahora: new Date() } as unknown as DepsResponder;
    const r = await procesarRespuestaCorreo({ asunto: "Re: [TP-SOL-20270101-AB12]", texto: "Confirmado", inReplyTo: "<m@x>", de: "intruso@otro.test" }, d);
    expect(r).toBeNull();
    expect(cambiar).not.toHaveBeenCalled();
    expect(JSON.stringify(avisarPO.mock.calls)).toContain("intruso@otro.test");
  });

  it("REQ-12267 F61: la fecha del correo nunca queda en el futuro ni truena", () => {
    const ahora = new Date("2026-12-26T12:00:00Z");
    expect(fechaRecibida("Fri, 01 Jan 2100 00:00:00 +0000", ahora)).toBe(ahora.toISOString());
    expect(fechaRecibida("basura", ahora)).toBe(ahora.toISOString());
    expect(fechaRecibida("2026-12-25T10:00:00Z", ahora)).toBe("2026-12-25T10:00:00.000Z");
  });

  it("REQ-12267 F68: el tope de correos es por remitente, no por fila de cliente", async () => {
    const pedirAMila = vi.fn();
    const d = { enabled: true, now: () => Date.now(), repo: { leadPorCorreo: async () => ({ id: "nuevo", email: "a@b.test" }), marcarInicio: async () => {}, contarRespuesta: async () => true },
      permitirRemitente: async () => false, pedirAMila, avisar: async () => {}, log: () => {} } as unknown as CorreoClienteDeps;
    const r = await atenderCorreoCliente({ de: "a@b.test", asunto: "x", texto: "hola", tipo: "persona", autenticacionFallida: false, messageId: "1", referencias: [] } as never, d);
    expect(r.estado).toBe("tope");
    expect(pedirAMila).not.toHaveBeenCalled();
  });
});
