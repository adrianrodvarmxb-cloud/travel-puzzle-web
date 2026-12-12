import { describe, it, expect } from "vitest";
import { estaColgada, resolverColgada, refDeUuid, RESERVING_LIMITE_MIN } from "./colgadas";

const now = new Date("2026-12-12T18:00:00Z");

describe("REQ-11345: reservas de Tangol colgadas en RESERVING (puro)", () => {
  it("REQ-11345: más de 15 min en RESERVING = colgada (fecha de D1 en UTC o ISO)", () => {
    expect(RESERVING_LIMITE_MIN).toBe(15);
    expect(estaColgada("2026-12-12 17:44:00", now)).toBe(true);
    expect(estaColgada("2026-12-12 17:46:00", now)).toBe(false);
    expect(estaColgada("2026-12-12T17:00:00.000Z", now)).toBe(true);
    expect(estaColgada("basura", now)).toBe(false);
  });
  it("REQ-11345: el folio sale del uuid tangol:<folio>", () => {
    expect(refDeUuid("tangol:SOL-1")).toBe("SOL-1");
    expect(refDeUuid("otra")).toBeNull();
  });
  it("REQ-11345: Tangol confirmó → CONFIRMED con su número, sin cobrar: aviso «cobra desde el panel»", () => {
    const r = resolverColgada({ action: "capture", bookingConfirmation: "OX1", confirmation: { date: "2027-01-01", adults: 1, children: 0, infants: 0, amount: 50, currency: "USD" } }, "SOL-1");
    expect(r.status).toBe("CONFIRMED");
    expect(r.supplierReference).toBe("OX1");
    expect(r.asunto).toContain("SOL-1");
    expect(r.texto).toContain("OX1");
    expect(r.texto).toContain("no se cobró");
  });
  it("REQ-11345: Tangol la tiene cancelada → REJECTED; no se libera sola aquí", () => {
    const r = resolverColgada({ action: "release", reason: "Tangol no tiene la reserva confirmada (cancelada)" }, "SOL-1");
    expect(r.status).toBe("REJECTED");
    expect(r.supplierReference).toBeNull();
    expect(r.texto).toContain("no se liberó");
  });
  it("REQ-11345: sin respuesta clara → PENDING_REVIEW y revisión a mano", () => {
    for (const d of [{ action: "review" as const, reason: "x" }, { action: "lookup" as const }]) {
      const r = resolverColgada(d, "SOL-1");
      expect(r.status).toBe("PENDING_REVIEW");
      expect(r.texto).toContain("ni se cobró ni se liberó");
    }
  });
});
