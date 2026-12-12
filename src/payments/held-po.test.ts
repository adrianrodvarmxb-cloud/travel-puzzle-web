import { describe, expect, it, vi } from "vitest";
import { avisarPORetencion } from "./held-po";

const held = { requestId: "req_1", amountCentavos: 250_000, heldAt: new Date("2026-12-11T18:00:00Z") };

describe("avisarPORetencion", () => {
  it("REQ-11252: carga la solicitud y manda al PO el aviso con folio, proveedor y monto", async () => {
    const avisar = vi.fn(async () => undefined);
    const ok = await avisarPORetencion(held, {
      adminUrl: "https://travelpuzzle.com.mx/admin/solicitudes",
      loadRequest: async () => ({ ref: "TP-9", tripTitle: "Sri Lanka", proveedor: { nombre: "Exotic Escapes", email: "spain@exoticescapes.co.in" }, adults: 2 }),
      avisar,
    });
    expect(ok).toBe(true);
    const [asunto, texto] = avisar.mock.calls[0] as unknown as [string, string];
    expect(asunto).toContain("TP-9");
    expect(texto).toContain("Proveedor: Exotic Escapes (spain@exoticescapes.co.in)");
    expect(texto).toContain("Retenido: MXN $2,500");
  });
  it("REQ-11252: sin solicitud no avisa", async () => {
    const avisar = vi.fn(async () => undefined);
    expect(await avisarPORetencion(held, { adminUrl: "x", loadRequest: async () => null, avisar })).toBe(false);
    expect(avisar).not.toHaveBeenCalled();
  });
});
