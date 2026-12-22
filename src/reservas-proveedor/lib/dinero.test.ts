import { describe, expect, it } from "vitest";
import { LIBERAR_AL_INSTANTE, decidirDinero, interpretarSettle, lineaDinero, asuntoDinero } from "./dinero";

const R = { folio: "TP-SOL-20261211-ABCD", proveedor: "Exotic Escapes", viaje: "Rajastán 8 días" };

describe("cobrar o liberar según el evento y cobroAuto (gates C y D)", () => {
  it("REQ-11317: «Confirmo» válido por el enlace con cobroAuto=1 → capturar; con cobroAuto=0 → el PO cobra desde el panel", () => {
    expect(decidirDinero({ estado: "confirmada", origen: "enlace" }, true)).toBe("capturar");
    expect(decidirDinero({ estado: "confirmada", origen: "enlace" }, false)).toBe("manual_cobrar");
  });

  it("REQ-11318: gate D firmado «B y luego A»: hoy B (no libera solo), la fase A queda en una constante pura", () => {
    expect(LIBERAR_AL_INSTANTE).toBe(false);
  });

  it("REQ-11318: fase A: «No hay lugar» por el enlace o 'vencida' por el barrido con cobroAuto=1 → liberar; con cobroAuto=0 → aviso al PO", () => {
    expect(decidirDinero({ estado: "rechazada", origen: "enlace" }, true, true)).toBe("liberar");
    expect(decidirDinero({ estado: "vencida", origen: "barrido" }, true, true)).toBe("liberar");
    expect(decidirDinero({ estado: "rechazada", origen: "enlace" }, false)).toBe("manual_liberar");
    expect(decidirDinero({ estado: "vencida", origen: "barrido" }, false)).toBe("manual_liberar");
  });

  it("REQ-11318: fase B (hoy, por omisión): nunca libera solo aunque cobroAuto=1", () => {
    expect(decidirDinero({ estado: "rechazada", origen: "enlace" }, true)).toBe("manual_liberar");
    expect(decidirDinero({ estado: "rechazada", origen: "enlace" }, true, false)).toBe("manual_liberar");
    expect(decidirDinero({ estado: "vencida", origen: "barrido" }, true, false)).toBe("manual_liberar");
    expect(decidirDinero({ estado: "confirmada", origen: "enlace" }, true, false)).toBe("capturar");
  });

  it("REQ-11318: un rechazo leído en un correo nunca libera solo (es menos certero que el enlace)", () => {
    expect(decidirDinero({ estado: "rechazada", origen: "correo" }, true)).toBe("manual_liberar");
  });
});

describe("resultado del cobro o la liberación", () => {
  it("REQ-11317: captura hecha (o ya hecha) → cobrado con el monto; los errores de Stripe o de estado no se disfrazan", () => {
    expect(interpretarSettle("capturar", { ok: true, result: "captured", centavos: 4_500_000 })).toEqual({ tipo: "cobrado", centavos: 4_500_000 });
    expect(interpretarSettle("capturar", { ok: true, result: "captured", centavos: 100, duplicate: true })).toEqual({ tipo: "cobrado", centavos: 100, duplicado: true });
    expect(interpretarSettle("capturar", { ok: false, code: "stripe_error" })).toEqual({ tipo: "error", accion: "cobrar", motivo: "Stripe rechazó la captura" });
    expect(interpretarSettle("capturar", { ok: false, code: "not_held" })).toMatchObject({ tipo: "error", motivo: expect.stringContaining("no hay retención vigente") });
    expect(interpretarSettle("capturar", { ok: false, code: "disabled" })).toMatchObject({ tipo: "error", motivo: expect.stringContaining("apagado") });
    expect(interpretarSettle("capturar", { ok: false, code: "needs_po", reasons: ["amount_over_limit"] })).toMatchObject({ tipo: "error", motivo: expect.stringContaining("amount_over_limit") });
  });

  it("REQ-11318: liberación hecha → liberado; fallida → error de liberar", () => {
    expect(interpretarSettle("liberar", { ok: true, result: "released", centavos: 250_000 })).toEqual({ tipo: "liberado", centavos: 250_000 });
    expect(interpretarSettle("liberar", { ok: false, code: "stripe_error" })).toEqual({ tipo: "error", accion: "liberar", motivo: "Stripe rechazó la cancelación" });
  });

  it("REQ-11317: el aviso al PO de cada cobro lleva folio, proveedor, número de confirmación y monto", () => {
    const d = { tipo: "cobrado" as const, centavos: 4_500_000 };
    expect(asuntoDinero(R, d, "EX-4471")).toBe("Cobro automático TP-SOL-20261211-ABCD: Exotic Escapes · MXN $45,000");
    expect(lineaDinero(d, "EX-4471")).toBe("Cobro automático (gate C): se cobraron MXN $45,000 de lo retenido. Número de confirmación: EX-4471.");
  });

  it("REQ-11317: con cobroAuto=0 el aviso dice «el proveedor confirmó, cobra desde el panel»; un error va con el motivo y sin reintentos", () => {
    expect(lineaDinero({ tipo: "manual", accion: "cobrar" })).toContain("El proveedor confirmó, cobra desde el panel");
    expect(asuntoDinero(R, { tipo: "manual", accion: "cobrar" })).toBeNull();
    const e = { tipo: "error" as const, accion: "cobrar" as const, motivo: "Stripe rechazó la captura" };
    // REQ-11658: el cobro ya se reintentó 3 veces (settleHold); el aviso no puede decir que no.
    expect(lineaDinero(e)).toBe("No se pudo cobrar: Stripe rechazó la captura. Se reintentó 3 veces; hazlo desde el panel (/admin/solicitudes).");
    expect(lineaDinero({ ...e, accion: "liberar" })).toBe("No se pudo liberar: Stripe rechazó la captura. No se reintentó; hazlo desde el panel (/admin/solicitudes).");
    expect(asuntoDinero(R, e)).toBe("Falló el cobro automático TP-SOL-20261211-ABCD: Exotic Escapes");
  });

  it("REQ-11318: liberada al instante o «libera desde el panel» con cobroAuto=0", () => {
    expect(lineaDinero({ tipo: "liberado", centavos: 250_000 })).toBe("Se liberó la retención de MXN $2,500 en la tarjeta del cliente (gate D, sin cargo).");
    expect(asuntoDinero(R, { tipo: "liberado", centavos: 250_000 })).toBe("Retención liberada TP-SOL-20261211-ABCD: Exotic Escapes · MXN $2,500");
    expect(lineaDinero({ tipo: "manual", accion: "liberar" })).toContain("libera la retención desde el panel");
  });

  it("REQ-11701: una pieza del carrito (sin retención) lleva su propia línea y el asunto normal", () => {
    const d = { tipo: "pieza", texto: "Pieza del carrito (viaje TPV-20261221-9F3A1C2B, sin retención): el prestador no confirmó; la pieza quedó sin cobro." } as const;
    expect(lineaDinero(d)).toBe(d.texto);
    expect(asuntoDinero(R, d)).toBeNull();
  });
});
