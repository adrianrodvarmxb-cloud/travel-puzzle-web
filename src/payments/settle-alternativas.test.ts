import { describe, it, expect, vi } from "vitest";
import { settleHold, type HeldPayment, type SettleDeps } from "./settle";
import { runHoldSweep, type SweepDeps } from "./hold-sweep";

const held: HeldPayment = {
  payment: { id: "pay_h1", paymentIntent: "pi_h1", amountCentavos: 150000, originalAmount: 1500, originalCurrency: "MXN", kind: "total" },
  request: { id: "req_1", ref: "SOL-1", tripTitle: "City tour", email: "ana@example.com", firstName: "Ana", date: "2026-12-10", adults: 2, children: 0, infants: 0 },
};
const alt = { calendarioUrl: "https://tp.test/reservar/city-tour", alternativas: [{ titulo: "Delta del Tigre", url: "https://tp.test/tours/t2" }] };

describe("REQ-11360: settleHold y el barrido mandan las alternativas al liberar", () => {
  it("REQ-11360: al liberar, el correo al cliente lleva las alternativas de ese folio", async () => {
    const sendCustomer = vi.fn(async (_m: { to: string; text: string }) => "m");
    const alternativas = vi.fn(async () => alt);
    const d: SettleDeps = { enabled: true, now: new Date(), siteUrl: "https://tp.test", logoUrl: "l", findHeld: vi.fn(async () => held), capture: vi.fn(), cancel: vi.fn(async () => ({})),
      markCaptured: vi.fn(async () => true), markReleased: vi.fn(async () => true), setRequestStatus: vi.fn(async () => undefined), sendCustomer, sendTeam: vi.fn(async () => "m"), alternativas };
    expect(await settleHold({ ref: "SOL-1", action: "release" }, d)).toMatchObject({ ok: true, result: "released" });
    expect(alternativas).toHaveBeenCalledWith("SOL-1");
    expect(sendCustomer.mock.calls[0][0].text).toContain("Delta del Tigre");
  });
  it("REQ-11360: si las alternativas fallan, el correo sale igual", async () => {
    const sendCustomer = vi.fn(async (_m: { to: string; text: string }) => "m");
    const d: SweepDeps = { enabled: true, now: new Date("2026-12-12T00:00:00Z"), siteUrl: "https://tp.test", logoUrl: "l",
      listHeld: vi.fn(async () => [{ payment: { id: "p", paymentIntent: null, amountCentavos: 1000, kind: "total" as const }, request: { id: "r", ref: "SOL-2", tripTitle: "T", email: "a@b.c", firstName: "A" }, heldAt: new Date("2026-12-01T00:00:00Z") }]),
      wasNoticed: vi.fn(async () => true), markNoticed: vi.fn(), estadoRetencion: async () => "canceled", cancel: vi.fn(), markReleased: vi.fn(async () => true), setRequestStatus: vi.fn(async () => undefined),
      sendCustomer, sendTeam: vi.fn(async () => "m"), alternativas: vi.fn(async () => { throw new Error("D1"); }) };
    expect(await runHoldSweep(d)).toMatchObject({ expired: 1 });
    expect(sendCustomer.mock.calls[0][0].text).toContain("No se te cobró nada.");
  });
});
