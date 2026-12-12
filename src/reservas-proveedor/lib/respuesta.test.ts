import { describe, expect, it } from "vitest";
import { clasificarRespuesta, esRechazoClaro, folioDelAsunto, textoPropio } from "./respuesta";

const abiertas = [{ folio: "TP-ABC123", messageId: "<sol-1@travelpuzzle.com.mx>" }, { folio: "TP-XYZ", messageId: null }];
const correo = (texto: string, extra: Record<string, unknown> = {}) => ({ asunto: "RE: [TP-ABC123] Solicitud de reserva · Beijing", texto, ...extra });

describe("respuesta del proveedor por correo (REQ-11258)", () => {
  it("REQ-11258: reconoce la solicitud por el hilo o por el folio del asunto; si no, no es de reservas", () => {
    expect(folioDelAsunto("Fwd: RE: [tp-abc123] Booking request")).toBe("TP-ABC123");
    expect(clasificarRespuesta({ asunto: "Hola", texto: "ok", inReplyTo: "sol-1@travelpuzzle.com.mx" }, abiertas)?.folio).toBe("TP-ABC123");
    expect(clasificarRespuesta({ asunto: "Hola", texto: "ok", references: ["<otro@x>", "<SOL-1@travelpuzzle.com.mx>"] }, abiertas)?.folio).toBe("TP-ABC123");
    expect(clasificarRespuesta({ asunto: "RE: [TP-XYZ] Solicitud", texto: "ok" }, abiertas)?.folio).toBe("TP-XYZ");
    expect(clasificarRespuesta({ asunto: "Tarifas 2027", texto: "no hay disponibilidad" }, abiertas)).toBeNull();
    expect(clasificarRespuesta({ asunto: "RE: [TP-OTRO] Solicitud", texto: "ok" }, abiertas)).toBeNull();
  });

  it("REQ-11258: un rechazo claro → rechazada (es y en)", () => {
    for (const t of ["Lo sentimos, no hay disponibilidad para esa fecha.", "Estamos completos ese día.", "Sorry, we are fully booked.", "Unfortunately we cannot confirm this booking."]) {
      expect(clasificarRespuesta(correo(t), abiertas)).toEqual({ folio: "TP-ABC123", estado: "rechazada", motivo: "rechazo_claro" });
    }
  });

  it("REQ-11258: «ok», «sí», «confirmado» por texto, cambio de hora o pregunta → revisión, NUNCA confirmada", () => {
    for (const t of ["ok", "Sí", "Confirmado, gracias", "Confirmed, ref FC-7781", "Podemos a las 11:00 en lugar de las 9", "¿Nos mandan los pasaportes?",
      "No hay lugar a las 9:00 pero sí a las 11:00", "No availability on the 10th, but we could offer the 11th", "No hay disponibilidad, ¿les sirve otra fecha?"]) {
      expect(clasificarRespuesta(correo(t), abiertas)?.estado).toBe("revision");
    }
  });

  it("REQ-11258: solo cuenta lo que escribió el proveedor, no la cita de nuestro correo", () => {
    const t = "Recibido, lo revisamos.\n\nEl jue, 11 dic 2026, Mila escribió:\n> No hay lugar: https://...\n";
    expect(textoPropio(t)).toBe("Recibido, lo revisamos.");
    expect(esRechazoClaro(t)).toBe(false);
    expect(esRechazoClaro("> no hay disponibilidad\nok")).toBe(false);
  });
});
