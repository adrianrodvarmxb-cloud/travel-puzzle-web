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

describe("REQ-11289: «estado <proveedor>» por la misma ruta", () => {
  it("REQ-11289: sin la firma del puente responde 401", async () => {
    vi.stubEnv("MILA_AVISOS_SECRET", "secreto-de-prueba");
    expect((await POST(pedir("Bearer otro", { texto: "estado Exotic" }))).status).toBe(401);
  });
  it("REQ-11289: con PROVEEDORES_MILA_ON apagada lo dice y no toca la base (no depende del modo de borradores)", async () => {
    vi.stubEnv("MILA_AVISOS_SECRET", "secreto-de-prueba");
    vi.stubEnv("PROVEEDORES_MILA_ON", "false"); vi.stubEnv("PROVEEDORES_BORRADORES_MODO", "manual");
    const r = await POST(pedir("Bearer secreto-de-prueba", { texto: "estado Exotic" }));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: false, respuesta: "El seguimiento de proveedores está apagado en el sitio." });
  });
});

describe("REQ-11593: decisión de un botón por la misma ruta", () => {
  it("REQ-11593: sin la firma del puente 401; con PROVEEDORES_MILA_ON apagada lo dice sin tocar la base", async () => {
    vi.stubEnv("MILA_AVISOS_SECRET", "secreto-de-prueba");
    expect((await POST(pedir("Bearer otro", { texto: "dejar prov_1" }))).status).toBe(401);
    vi.stubEnv("PROVEEDORES_MILA_ON", "false");
    const r = await POST(pedir("Bearer secreto-de-prueba", { texto: "cerrar prov_1 dc:04" }));
    expect(await r.json()).toEqual({ ok: false, respuesta: "El seguimiento de proveedores está apagado en el sitio." });
  });
});
