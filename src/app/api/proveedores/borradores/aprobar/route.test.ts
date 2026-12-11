// REQ-11156: la ruta que recibe el «sí B-…» de Adri desde Mila: firma y bandera (sin D1 ni Resend).
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const pedir = (auth?: string, body: unknown = { texto: "sí B-3F2A9C" }) =>
  new Request("https://s/api/proveedores/borradores/aprobar", { method: "POST", headers: { "content-type": "application/json", ...(auth ? { authorization: auth } : {}) }, body: JSON.stringify(body) });

afterEach(() => vi.unstubAllEnvs());

describe("REQ-11156: POST /api/proveedores/borradores/aprobar", () => {
  it("REQ-11156: sin el secreto del puente (o con otro) responde 401 y no toca nada", async () => {
    vi.stubEnv("MILA_AVISOS_SECRET", "secreto-de-prueba");
    expect((await POST(pedir())).status).toBe(401);
    expect((await POST(pedir("Bearer otro"))).status).toBe(401);
  });
  it("REQ-11156: con el modo de hoy («manual») no hace nada aunque la firma sea buena", async () => {
    vi.stubEnv("MILA_AVISOS_SECRET", "secreto-de-prueba");
    vi.stubEnv("PROVEEDORES_MILA_ON", "true"); vi.stubEnv("PROVEEDORES_BORRADORES_ON", "true"); vi.stubEnv("PROVEEDORES_BORRADORES_MODO", "manual");
    const r = await POST(pedir("Bearer secreto-de-prueba"));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: false, respuesta: "La aprobación por WhatsApp está apagada; usa el panel de borradores." });
  });
});
