import { describe, expect, it } from "vitest";
import { correoCancelacionTangol } from "./cancel-email";
import { mensajeCancelacion } from "./cancel-mensaje";
import { estadoReservaApi } from "@/octo/lib/estado-admin";

const base = { ref: "SOL-1", bookingConfirmation: "OX2528", tripTitle: "Recoleta a pie", date: "2026-12-20", firstName: "Ana", language: "es", logoUrl: "https://x/l.png" };

describe("REQ-11343: correo, mensajes del gestor y botón", () => {
  it("REQ-11343: el correo al cliente da el número y no promete montos ni plazos de reembolso", () => {
    const m = correoCancelacionTangol(base);
    expect(m.subject).toBe("Tu reserva SOL-1 quedó cancelada");
    expect(m.text).toContain("OX2528");
    expect(m.text).not.toMatch(/\$|\d+ ?(días|horas)|neto|comisi/i);
    expect(m.html).toContain("Hola Ana:");
    expect(correoCancelacionTangol({ ...base, language: "en" }).subject).toBe("Your booking SOL-1 has been canceled");
  });

  it("REQ-11343: el gestor explica cada resultado con su código HTTP", () => {
    expect(mensajeCancelacion({ ok: true, result: "canceled" }).http).toBe(200);
    expect(mensajeCancelacion({ ok: false, code: "advisor", reason: "out_of_window" })).toEqual({ texto: expect.stringContaining("plazo"), http: 409 });
    expect(mensajeCancelacion({ ok: false, code: "duplicate" }).http).toBe(409);
    expect(mensajeCancelacion({ ok: false, code: "review" }).http).toBe(502);
  });

  it("REQ-11343: el botón solo aparece en reservas de Tangol confirmadas con número", () => {
    const f = { provider: "tangol", status: "CONFIRMED", supplierReference: "OX2528", delivery: null };
    expect(estadoReservaApi(f)?.cancelable).toBe(true);
    expect(estadoReservaApi({ ...f, supplierReference: null })?.cancelable).toBe(false);
    expect(estadoReservaApi({ ...f, status: "CANCELLED" })?.cancelable).toBe(false);
    expect(estadoReservaApi({ ...f, provider: "bigbus-octo" })?.cancelable).toBe(false);
    expect(estadoReservaApi({ ...f, status: "CANCELLING" })?.tono).toBe("alerta");
  });
});
