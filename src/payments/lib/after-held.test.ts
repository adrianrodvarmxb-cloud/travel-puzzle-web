import { describe, expect, it } from "vitest";
import { componerAfterHeld, reservaEnLinea } from "./after-held";

describe("ganchos tras la retención (REQ-11263)", () => {
  it("REQ-11263: Tangol y la reserva al proveedor corren los dos; si uno falla, el otro sigue", async () => {
    const corridos: string[] = [];
    const logs: string[] = [];
    const { afterHeld } = componerAfterHeld([
      async () => { throw new Error("tangol caído"); },
      async (ref) => { corridos.push(ref); return "enviada"; },
    ], (m) => logs.push(m));
    expect(await afterHeld!("SOL-1")).toEqual([null, "enviada"]);
    expect(corridos).toEqual(["SOL-1"]);
    expect(logs[0]).toContain("tangol caído");
  });

  it("REQ-11263: sin ganchos (Tangol apagado y nada más) no agrega afterHeld", () => {
    expect(componerAfterHeld([undefined])).toEqual({});
  });
});

describe("REQ-11336 / REQ-11340: qué hizo la reserva en línea tras la retención", () => {
  it("REQ-11336: confirmada y cobrada (captured) → el voucher es el único correo al cliente", () => {
    expect(reservaEnLinea([{ ok: true, result: "captured", bookingConfirmation: "OX1" }, "enviada"])).toEqual({ confirmada: true, atendida: true });
    expect(reservaEnLinea({ ok: true, result: "captured", bookingConfirmation: "OX1" })).toEqual({ confirmada: true, atendida: true });
  });
  it("REQ-11340: reservada con OK del PO pendiente, en revisión o rechazada → atendida (sin «pídela al proveedor»), pero no confirmada", () => {
    expect(reservaEnLinea([{ ok: true, result: "needs_po", bookingConfirmation: "OX1", reasons: ["price_changed"] }])).toEqual({ confirmada: false, atendida: true });
    expect(reservaEnLinea([{ ok: false, code: "review" }])).toEqual({ confirmada: false, atendida: true });
    expect(reservaEnLinea([{ ok: true, result: "released" }])).toEqual({ confirmada: false, atendida: true });
  });
  it("REQ-11336: lo que no es de Tangol o está apagado deja todo como hoy", () => {
    expect(reservaEnLinea([{ ok: false, code: "not_tangol" }, null])).toEqual({ confirmada: false, atendida: false });
    // REQ-11174: Extime por TourCMS: lo que no es suyo o se hace a mano deja el aviso «pídela al proveedor»
    expect(reservaEnLinea([{ ok: false, code: "not_extime" }, { ok: false, code: "manual" }])).toEqual({ confirmada: false, atendida: false });
    expect(reservaEnLinea([{ ok: false, code: "not_tangol" }, { ok: true, result: "captured", bookingId: "B1" }])).toEqual({ confirmada: true, atendida: true });
    expect(reservaEnLinea([{ ok: false, code: "disabled" }])).toEqual({ confirmada: false, atendida: false });
    expect(reservaEnLinea(undefined)).toEqual({ confirmada: false, atendida: false });
    expect(reservaEnLinea("texto")).toEqual({ confirmada: false, atendida: false });
  });
});
