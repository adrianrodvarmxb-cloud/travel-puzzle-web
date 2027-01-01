// REQ-11988: «Enviar ya» no dice ok si el correo no salió. npx vitest run "src/app/api/admin/borradores/[id]/route.test.ts"
import { describe, expect, it, vi } from "vitest";

const enviarVencidos = vi.hoisted(() => vi.fn());
vi.mock("@/trips/deps", () => ({ requireAdmin: async () => ({ id: "admin" }) }));
vi.mock("@/proveedores/deps", () => ({ borradoresEncendido: () => true, proveedoresEncendido: () => true, proveedoresDeps: () => ({}) }));
vi.mock("@/proveedores/borradores", () => ({ accionDelPO: async () => ({ ok: true, borrador: { estado: "programado" } }), enviarVencidos }));

import { PUT } from "./route";

const put = (accion: string) => PUT(new Request("http://x", { method: "PUT", body: JSON.stringify({ accion }) }), { params: Promise.resolve({ id: "b1" }) });

describe("REQ-11988: «Enviar ya»", () => {
  it("REQ-11988: con error de envío responde ok:false y el motivo", async () => {
    enviarVencidos.mockResolvedValue({ enviados: 0, errores: ["b1: Resend 500"] });
    const r = await put("enviar_ahora");
    expect(r.status).toBe(502);
    expect(await r.json()).toMatchObject({ ok: false, motivo: "b1: Resend 500" });
  });
  it("REQ-11988: si salió, ok:true; cancelar no depende del envío", async () => {
    enviarVencidos.mockResolvedValue({ enviados: 1, errores: [] });
    expect(await (await put("enviar_ahora")).json()).toMatchObject({ ok: true });
    expect(await (await put("cancelar")).json()).toMatchObject({ ok: true, salida: null });
  });
});
