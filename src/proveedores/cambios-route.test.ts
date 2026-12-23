// REQ-10885: la entrada de la lista diaria: sin clave no pasa, apagada no hace nada y nunca devuelve netos.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ recibir: vi.fn(), aplicar: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ getPrisma: () => ({}) }));
vi.mock("@/proveedores/cambios", () => ({ recibirLista: m.recibir, aplicarCambios: m.aplicar }));
import { POST } from "@/app/api/proveedores/cambios/route";

const pedir = (clave?: string) => POST(new Request("https://x/api/proveedores/cambios", { method: "POST", body: "{}", headers: clave ? { authorization: `Bearer ${clave}` } : {} }));
beforeEach(() => {
  m.recibir.mockReset().mockResolvedValue({ ok: true, recibidos: 1, repetidos: 0, ignorados: [], propuestas: null });
  m.aplicar.mockReset().mockResolvedValue({ aplicados: 1, errores: [] });
  vi.stubEnv("PROVEEDORES_CAMBIOS_SECRET", "clave-de-prueba"); vi.stubEnv("PROVEEDORES_MILA_ON", "true");
});
afterEach(() => vi.unstubAllEnvs());

describe("REQ-10885: POST /api/proveedores/cambios", () => {
  it("REQ-10885: sin clave, con otra o sin secreto cargado responde 401", async () => {
    expect((await pedir()).status).toBe(401);
    expect((await pedir("otra")).status).toBe(401);
    vi.stubEnv("PROVEEDORES_CAMBIOS_SECRET", "");
    expect((await pedir("")).status).toBe(401);
  });
  it("REQ-10885: con la bandera apagada no lee ni guarda", async () => {
    expect(await (await pedir("clave-de-prueba")).json()).toEqual({ success: true, skipped: "cambios_off" });
    expect(m.recibir).not.toHaveBeenCalled();
  });
  it("REQ-10684: encendida solo registra; aplica con su propia bandera", async () => {
    vi.stubEnv("PROVEEDORES_CAMBIOS_ON", "true");
    expect(await (await pedir("clave-de-prueba")).json()).toMatchObject({ recibidos: 1, aplicacion: null });
    expect(m.aplicar).not.toHaveBeenCalled();
    vi.stubEnv("PROVEEDORES_CAMBIOS_APLICAR_ON", "true");
    await pedir("clave-de-prueba");
    expect(m.aplicar).toHaveBeenCalledOnce();
  });
  it("REQ-10885: una lista mal formada responde 400 con los motivos", async () => {
    vi.stubEnv("PROVEEDORES_CAMBIOS_ON", "true");
    m.recibir.mockResolvedValue({ ok: false, motivos: ["la lista no es JSON"] });
    const r = await pedir("clave-de-prueba");
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ success: false, motivos: ["la lista no es JSON"] });
  });
});
