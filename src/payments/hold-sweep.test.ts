import { describe, it, expect, vi } from "vitest";
import { runHoldSweep, type SweepDeps, type HeldRow } from "./hold-sweep";

const DAY = 86_400_000;
const now = new Date("2026-11-15T12:00:00Z");
const row = (id: string, ageDays: number): HeldRow => ({
  payment: { id, paymentIntent: `pi_${id}`, amountCentavos: 150000, kind: "total" },
  request: { id: `r_${id}`, ref: `TP-${id}`, tripTitle: "Tour", email: `${id}@x.com`, firstName: "Ana" },
  heldAt: new Date(now.getTime() - ageDays * DAY),
});
function mk(rows: HeldRow[], over: Partial<SweepDeps> = {}) {
  const sent = new Set<string>();
  const d: SweepDeps = {
    enabled: true, now, siteUrl: "https://tp.test", logoUrl: "https://tp.test/l.png",
    listHeld: vi.fn(async () => rows),
    wasNoticed: vi.fn(async (id) => sent.has(id)),
    markNoticed: vi.fn(async (id) => { sent.add(id); }),
    cancel: vi.fn(async () => undefined),
    estadoRetencion: vi.fn(async () => "canceled"),
    markReleased: vi.fn(async () => true),
    setRequestStatus: vi.fn(async () => undefined),
    sendCustomer: vi.fn(async () => undefined),
    sendTeam: vi.fn(async () => undefined),
    ...over,
  };
  return d;
}

describe("runHoldSweep", () => {
  it("REQ-3484: apagado no toca nada", async () => {
    const d = mk([row("a", 6)], { enabled: false });
    expect(await runHoldSweep(d)).toEqual({ skipped: "disabled" });
    expect(d.listHeld).not.toHaveBeenCalled();
  });
  it("REQ-3484: el día 5 avisa al equipo una sola vez y no cobra ni libera", async () => {
    const d = mk([row("a", 5.2)]);
    expect(await runHoldSweep(d)).toMatchObject({ noticed: 1, expired: 0 });
    expect(d.sendTeam).toHaveBeenCalledTimes(1);
    expect((d.sendTeam as any).mock.calls[0][0].subject).toContain("TP-a");
    expect(d.cancel).not.toHaveBeenCalled();
    expect(await runHoldSweep(d)).toMatchObject({ noticed: 0 });
    expect(d.sendTeam).toHaveBeenCalledTimes(1);
  });
  it("REQ-3484: antes del día 5 no avisa", async () => {
    const d = mk([row("a", 2)]);
    expect(await runHoldSweep(d)).toMatchObject({ noticed: 0, expired: 0 });
    expect(d.sendTeam).not.toHaveBeenCalled();
  });
  it("REQ-3484: al vencer libera, cierra la solicitud y avisa al cliente y al equipo", async () => {
    const d = mk([row("a", 7.1)]);
    expect(await runHoldSweep(d)).toMatchObject({ expired: 1 });
    expect(d.cancel).toHaveBeenCalledWith("pi_a", "release_a");
    expect(d.markReleased).toHaveBeenCalledWith("a");
    expect(d.setRequestStatus).toHaveBeenCalledWith("r_a", "closed");
    expect(d.sendCustomer).toHaveBeenCalledTimes(1);
    expect((d.sendTeam as any).mock.calls[0][0].text).toContain("venció");
  });
  it("REQ-3484: si Stripe ya la había liberado sola, igual la cierra en la base", async () => {
    const d = mk([row("a", 8)], { cancel: vi.fn(async () => { throw new Error("Stripe 400: ya cancelado"); }) });
    expect(await runHoldSweep(d)).toMatchObject({ expired: 1 });
    expect(d.markReleased).toHaveBeenCalled();
  });
  it("REQ-3484: si otra vía ya la liberó (mark devuelve false) no manda correos", async () => {
    const d = mk([row("a", 8)], { markReleased: vi.fn(async () => false) });
    expect(await runHoldSweep(d)).toMatchObject({ expired: 0 });
    expect(d.sendCustomer).not.toHaveBeenCalled();
  });
  it("REQ-3484: un fallo en una retención no detiene a las demás", async () => {
    const d = mk([row("a", 8), row("b", 8)], { setRequestStatus: vi.fn().mockRejectedValueOnce(new Error("db")).mockResolvedValue(undefined) });
    const r = await runHoldSweep(d);
    expect(r).toMatchObject({ expired: 1, failed: 1 });
  });

  // REQ-11344: caso real (Tangol OX2528 / solicitud confirmada por enlace): el proveedor ya confirmó y la tarjeta sigue retenida.
  const viva = { proveedor: "Tangol", numero: "OX2528", estado: "confirmada" };
  it("REQ-11344: al día 7 NO libera, NO cobra y NO manda «Liberamos tu tarjeta» si el proveedor ya confirmó", async () => {
    const avisarPO = vi.fn(async () => undefined);
    const d = mk([row("a", 7.1)], { confirmadaConProveedor: vi.fn(async () => viva), avisarPO });
    const r = await runHoldSweep(d);
    expect(r).toMatchObject({ expired: 0, protegidas: 1, failed: 0 });
    expect(d.cancel).not.toHaveBeenCalled();
    expect(d.markReleased).not.toHaveBeenCalled();
    expect(d.setRequestStatus).not.toHaveBeenCalled();
    expect(d.sendCustomer).not.toHaveBeenCalled();
    expect(avisarPO).toHaveBeenCalledTimes(1);
    expect((avisarPO.mock.calls[0] as unknown as string[])[0]).toContain("VENCIDA");
  });
  it("REQ-11344: avisa urgente al PO el día 5 y el día 6 (una vez cada uno) con folio, proveedor, número y fecha límite", async () => {
    const avisarPO = vi.fn(async (_a: string, _t: string) => undefined);
    const rows = [row("a", 5.2)];
    const d = mk(rows, { confirmadaConProveedor: vi.fn(async () => viva), avisarPO });
    await runHoldSweep(d);
    await runHoldSweep(d); // la hora siguiente no repite
    expect(avisarPO).toHaveBeenCalledTimes(1);
    const [asunto, texto] = avisarPO.mock.calls[0];
    expect(asunto).toContain("URGENTE");
    expect(asunto).toContain("TP-a");
    expect(texto).toContain("Tangol");
    expect(texto).toContain("OX2528");
    expect(texto).toContain("Fecha límite de la retención");
    rows[0] = row("a", 6.1);
    await runHoldSweep(d);
    expect(avisarPO).toHaveBeenCalledTimes(2);
    expect(avisarPO.mock.calls[1][0]).toContain("día 6");
    expect(d.cancel).not.toHaveBeenCalled();
    expect(d.sendCustomer).not.toHaveBeenCalled();
  });
  it("REQ-11344: antes del día 5 no avisa nada aunque esté confirmada", async () => {
    const avisarPO = vi.fn(async () => undefined);
    const d = mk([row("a", 3)], { confirmadaConProveedor: vi.fn(async () => viva), avisarPO });
    expect(await runHoldSweep(d)).toMatchObject({ noticed: 0, expired: 0, protegidas: 0 });
    expect(avisarPO).not.toHaveBeenCalled();
    expect(d.sendTeam).not.toHaveBeenCalled();
  });
  it("REQ-11344: sin el canal del PO, el aviso urgente va al equipo", async () => {
    const d = mk([row("a", 5.5)], { confirmadaConProveedor: vi.fn(async () => viva) });
    await runHoldSweep(d);
    expect((d.sendTeam as any).mock.calls[0][0].subject).toContain("URGENTE");
  });
  it("REQ-11344: si no se puede saber si el proveedor confirmó, no libera (cuenta como fallo y reintenta)", async () => {
    const d = mk([row("a", 8)], { confirmadaConProveedor: vi.fn(async () => { throw new Error("db"); }) });
    expect(await runHoldSweep(d)).toMatchObject({ expired: 0, failed: 1 });
    expect(d.cancel).not.toHaveBeenCalled();
  });
  it("REQ-11344: sin reserva viva con el proveedor, al vencer libera como antes", async () => {
    const d = mk([row("a", 7.1)], { confirmadaConProveedor: vi.fn(async () => null), avisarPO: vi.fn() });
    expect(await runHoldSweep(d)).toMatchObject({ expired: 1, protegidas: 0 });
    expect(d.cancel).toHaveBeenCalled();
  });

  const noLibera = vi.fn(async () => { throw new Error("Stripe 400: status of succeeded"); });
  it("REQ-11765: si Stripe ya la cobró, no le dice al cliente «sin cargo»: avisa al PO una sola vez", async () => {
    const avisarPO = vi.fn(async (_a: string, _t: string) => undefined);
    const d = mk([row("a", 8)], { cancel: noLibera, estadoRetencion: vi.fn(async () => "succeeded"), avisarPO });
    expect(await runHoldSweep(d)).toMatchObject({ expired: 0, failed: 1 });
    await runHoldSweep(d);
    expect(d.markReleased).not.toHaveBeenCalled();
    expect(d.sendCustomer).not.toHaveBeenCalled();
    expect(avisarPO).toHaveBeenCalledTimes(1);
    expect(avisarPO.mock.calls[0][1]).toContain("pi_a");
  });
  it("REQ-11765: si no se sabe en qué quedó (Stripe caída o aún retenida), no la cierra y reintenta", async () => {
    for (const estadoRetencion of [vi.fn(async () => "requires_capture"), vi.fn(async () => { throw new Error("timeout"); })]) {
      const d = mk([row("a", 8)], { cancel: noLibera, estadoRetencion });
      expect(await runHoldSweep(d)).toMatchObject({ expired: 0, failed: 1 });
      expect(d.markReleased).not.toHaveBeenCalled();
      expect(d.sendCustomer).not.toHaveBeenCalled();
    }
  });
});
