// REQ-11286: la ruta admin que fija el recordatorio con fecha: sin sesión de ADMIN responde 401 y no toca nada.
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/trips/deps", () => ({ requireAdmin: vi.fn(async () => false) }));
const fijar = vi.fn();
vi.mock("@/proveedores/deps", () => ({ proveedoresEncendido: (env: Record<string, string | undefined>) => env.PROVEEDORES_MILA_ON === "true",
  proveedoresDeps: () => ({ repo: { todos: async () => [{ id: "fantastica-china" }] }, recordatorios: { fijar } }) }));

import { requireAdmin } from "@/trips/deps";
import { PUT } from "./route";

const pedir = (body: unknown) => new Request("https://s/api/admin/proveedores/fantastica-china/recordatorio", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const params = { params: Promise.resolve({ id: "fantastica-china" }) };

afterEach(() => { vi.unstubAllEnvs(); fijar.mockReset(); vi.mocked(requireAdmin).mockResolvedValue(false); });

describe("REQ-11286: PUT /api/admin/proveedores/[id]/recordatorio", () => {
  it("REQ-11286: sin sesión de ADMIN responde 401 y no escribe", async () => {
    vi.stubEnv("PROVEEDORES_MILA_ON", "true");
    expect((await PUT(pedir({ recordarEl: "2099-12-15" }), params)).status).toBe(401);
    expect(fijar).not.toHaveBeenCalled();
  });

  it("REQ-11286: con ADMIN y la bandera apagada responde 409; con datos inválidos, 400", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(true);
    expect((await PUT(pedir({ recordarEl: "2099-12-15" }), params)).status).toBe(409);
    vi.stubEnv("PROVEEDORES_MILA_ON", "true");
    expect((await PUT(pedir({ recordarEl: 15 }), params)).status).toBe(400);
    expect((await PUT(pedir({ recordarEl: "15/12/2099" }), params)).status).toBe(400);
    expect(fijar).not.toHaveBeenCalled();
  });

  it("REQ-11286: con ADMIN y la bandera encendida fija la fecha y el motivo", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(true);
    vi.stubEnv("PROVEEDORES_MILA_ON", "true");
    const r = await PUT(pedir({ recordarEl: "2099-12-15", motivo: "Si no contestan" }), params);
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ ok: true, recordarEl: "2099-12-15", recordarMotivo: "Si no contestan" });
    expect(fijar).toHaveBeenCalledWith("fantastica-china", "2099-12-15", "Si no contestan", expect.any(String));
  });
});
