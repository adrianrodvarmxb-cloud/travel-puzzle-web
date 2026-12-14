import { describe, it, expect, vi } from "vitest";
import { cancelarTangolPorMila } from "./cancelar-tangol";
import { planCancelTangol, porMila, resultadoCancelTangol, RETENCION_TANGOL } from "./lib/cancelar-tangol";
import type { CancelDeps, TangolBookingToCancel } from "../tangol/cancel";

const NOW = new Date("2026-12-13T12:00:00Z");
const booking = (o: Partial<TangolBookingToCancel> = {}): TangolBookingToCancel => ({
  bookingReference: "SOL-1", bookingConfirmation: "OX2600", currency: "USD", tourDate: "2026-12-20", hoursCancelation: 48, status: "CONFIRMED", modoTest: false, ...o,
});

function cancelDeps(o: Partial<CancelDeps> = {}, b: TangolBookingToCancel | null = booking()) {
  const team: { subject: string; text: string }[] = [];
  const d: CancelDeps = {
    enabled: true,
    now: () => NOW,
    loadBooking: vi.fn(async () => b),
    claimCancel: vi.fn(async () => true),
    cancelBooking: vi.fn(async () => ({ outcome: "canceled", totalCancelAmount: 12.5, currency: "USD" }) as never),
    getBookingDetails: vi.fn(async () => ({}) as never),
    markCanceled: vi.fn(async () => undefined),
    notifyTeam: vi.fn(async (m) => { team.push(m); }),
    releaseClaim: vi.fn(async () => undefined),
    notifyCustomer: vi.fn(async () => undefined),
    ...o,
  };
  return { d, team };
}

describe("REQ-11398: Mila cancela por el cliente su reserva de Tangol (parte 2)", () => {
  it("REQ-11398: sin la retención ofrecida, Mila primero ofrece cambiar la fecha y no llama a Tangol", async () => {
    const { d } = cancelDeps();
    const out = await cancelarTangolPorMila("SOL-1", { retencionOfrecida: false, soloPlan: false }, d);
    expect(out).toEqual({ tipo: "plan", plan: { ok: false, code: "retencion", motivo: RETENCION_TANGOL } });
    expect(d.cancelBooking).not.toHaveBeenCalled();
  });

  it("REQ-11398: tras la retención y dentro del plazo, cancela una sola vez; el PO lee que la pidió el cliente a Mila y que el reembolso lo aprueba él", async () => {
    const { d, team } = cancelDeps();
    const out = await cancelarTangolPorMila("SOL-1", { retencionOfrecida: true, soloPlan: false }, d);
    expect(out?.tipo).toBe("hecho");
    expect(out && out.tipo === "hecho" && out.res.mensaje).toMatch(/cancelada sin cargo/);
    expect(d.cancelBooking).toHaveBeenCalledTimes(1);
    expect(team[0].subject).toMatch(/la pidió el cliente a Mila/);
    expect(team[0].text).toMatch(/apruébalo tú cuando Tangol devuelva/);
  });

  it("REQ-11398: la vista previa da la fecha límite sin cancelar", async () => {
    const { d } = cancelDeps();
    const out = await cancelarTangolPorMila("SOL-1", { retencionOfrecida: true, soloPlan: true }, d);
    expect(out).toMatchObject({ tipo: "plan", plan: { ok: true, tipo: "cancelar_tangol", fechaLimite: "18 de diciembre de 2026, 00:00 (hora UTC)" } });
    expect(d.cancelBooking).not.toHaveBeenCalled();
  });

  it("REQ-11398: fuera del plazo sin cargo no se cancela: lo ve el equipo (proveedor_api), aunque ya se ofreció la retención", async () => {
    const { d } = cancelDeps({}, booking({ tourDate: "2026-12-14" }));
    const out = await cancelarTangolPorMila("SOL-1", { retencionOfrecida: true, soloPlan: false }, d);
    expect(out).toMatchObject({ tipo: "plan", plan: { ok: false, code: "proveedor_api" } });
    expect(d.cancelBooking).not.toHaveBeenCalled();
  });

  it("REQ-11398: sin confirmar o sin plazo informado tampoco se cancela en automático", () => {
    expect(planCancelTangol({ action: "advisor", reason: "not_confirmed" }, true)).toMatchObject({ ok: false, code: "proveedor_api" });
    expect(planCancelTangol({ action: "advisor", reason: "no_window" }, true)).toMatchObject({ ok: false, code: "proveedor_api" });
  });

  it("REQ-11398: con la bandera apagada o sin reserva guardada devuelve null (sigue la regla de siempre)", async () => {
    expect(await cancelarTangolPorMila("SOL-1", { retencionOfrecida: true, soloPlan: false }, cancelDeps({ enabled: false }).d)).toBeNull();
    expect(await cancelarTangolPorMila("SOL-1", { retencionOfrecida: true, soloPlan: false }, cancelDeps({}, null).d)).toBeNull();
  });

  it("REQ-11398: si Tangol rechaza o falla, Mila lo registra para el equipo y no dice que se canceló", async () => {
    const { d } = cancelDeps({ cancelBooking: vi.fn(async () => ({ outcome: "rejected", error: { code: "X", message: "no" } }) as never) });
    const out = await cancelarTangolPorMila("SOL-1", { retencionOfrecida: true, soloPlan: false }, d);
    expect(out).toMatchObject({ tipo: "plan", plan: { ok: false, code: "proveedor_api" } });
    const err = await cancelarTangolPorMila("SOL-1", { retencionOfrecida: true, soloPlan: false }, cancelDeps({ loadBooking: vi.fn().mockResolvedValueOnce(booking()).mockRejectedValueOnce(new Error("red")) }).d);
    expect(err).toMatchObject({ tipo: "plan", plan: { ok: false, code: "proveedor_api" } });
  });

  it("REQ-11398: a dos pedidos seguidos no se cancela dos veces y el segundo oye que ya se recibió", () => {
    expect(resultadoCancelTangol({ ok: false, code: "duplicate" })).toMatchObject({ ok: true, mensaje: expect.stringMatching(/Ya recibimos/) });
    expect(resultadoCancelTangol({ ok: false, code: "review" })).toMatchObject({ ok: true, mensaje: expect.stringMatching(/Estamos confirmando/) });
  });

  it("REQ-11398: al cliente nunca se le dan montos ni penalidades", () => {
    const textos = [RETENCION_TANGOL, ...(["ok", "duplicate", "review", "rejected", "advisor", "error"] as const).map((c) => {
      const r = resultadoCancelTangol(c === "ok" ? { ok: true, result: "canceled" } : c === "error" ? null : c === "advisor" ? { ok: false, code: "advisor", reason: "out_of_window" } : { ok: false, code: c });
      return r.ok ? r.mensaje : r.motivo;
    })];
    for (const t of textos) expect(t).not.toMatch(/\$|USD|MXN|neto|penalidad|\d+ ?%/i);
  });

  it("REQ-11398: porMila solo cambia el aviso al equipo", async () => {
    const { d } = cancelDeps();
    const m = porMila(d);
    expect(m.cancelBooking).toBe(d.cancelBooking);
    await m.notifyTeam({ subject: "Cancelada SOL-1", text: "Tangol canceló." });
    expect(d.notifyTeam).toHaveBeenCalledWith(expect.objectContaining({ subject: "Cancelada SOL-1 (la pidió el cliente a Mila)" }));
  });
});
