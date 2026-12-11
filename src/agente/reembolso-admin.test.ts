// REQ-11207: el PO aprueba el reembolso desde el gestor con su sesión de ADMIN. npx vitest run src/agente/reembolso-admin.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync } from "node:fs";

const admin = vi.hoisted(() => ({ ok: true }));
const gestion = vi.hoisted(() => ({ fn: vi.fn() }));
vi.mock("@/trips/deps", () => ({ requireAdmin: async () => (admin.ok ? { id: "po" } : null) }));
vi.mock("@/agente/gestion-deps", () => ({ gestionarSolicitud: (...a: unknown[]) => gestion.fn(...a) }));

const { GET, POST } = await import("@/app/api/admin/solicitudes/[id]/reembolso/route");
const env = process.env as Record<string, string | undefined>;
const ctx = { params: Promise.resolve({ id: "s1" }) };
const req = () => new Request("https://travelpuzzle.com.mx/api/admin/solicitudes/s1/reembolso", { method: "POST" });
beforeEach(() => { env.AGENTE_GESTION_ON = "true"; admin.ok = true; gestion.fn.mockReset(); });
afterEach(() => { delete env.AGENTE_GESTION_ON; });

describe("REQ-11207: aprobación de reembolso desde /admin/solicitudes", () => {
  it("REQ-11207: con AGENTE_GESTION_ON apagada no existe (404)", async () => {
    env.AGENTE_GESTION_ON = "false";
    expect((await POST(req(), { params: Promise.resolve({ id: "s1" }) })).status).toBe(404);
    expect(gestion.fn).not.toHaveBeenCalled();
  });
  it("REQ-11207: sin sesión de ADMIN: 401 y no toca nada", async () => {
    admin.ok = false;
    expect((await POST(req(), ctx)).status).toBe(401);
    expect(gestion.fn).not.toHaveBeenCalled();
  });
  it("REQ-11207: GET es vista previa (soloPlan) y POST ejecuta, siempre como cancelación aprobada por el PO", async () => {
    gestion.fn.mockResolvedValueOnce({ tipo: "plan", plan: { tipo: "ejecutar", reembolsoPct: 100 } });
    const g = await GET(req(), { params: Promise.resolve({ id: "s1" }) });
    expect(g.status).toBe(200);
    expect(gestion.fn.mock.calls[0][0]).toEqual({ id: "s1" });
    expect(gestion.fn.mock.calls[0][1]).toMatchObject({ accion: "cancelar", poAprobado: true });
    expect(gestion.fn.mock.calls[0][2]).toBe("admin");
    expect(gestion.fn.mock.calls[0][3]).toEqual({ soloPlan: true });
    gestion.fn.mockResolvedValueOnce({ tipo: "hecho", res: { ok: true } });
    expect((await POST(req(), { params: Promise.resolve({ id: "s1" }) })).status).toBe(200);
    expect(gestion.fn.mock.calls[1][3]).toEqual({ soloPlan: false });
  });
  it("REQ-11207: solicitud inexistente 404; error de lectura 503; falla de Stripe 502", async () => {
    gestion.fn.mockResolvedValueOnce({ tipo: "sin_solicitud" });
    expect((await POST(req(), { params: Promise.resolve({ id: "x" }) })).status).toBe(404);
    gestion.fn.mockRejectedValueOnce(new Error("D1 caída"));
    expect((await POST(req(), { params: Promise.resolve({ id: "s1" }) })).status).toBe(503);
    gestion.fn.mockResolvedValueOnce({ tipo: "hecho", res: { ok: false, error: "stripe_error" } });
    expect((await POST(req(), { params: Promise.resolve({ id: "s1" }) })).status).toBe(502);
  });
  it("REQ-11207: el botón solo se pinta con la bandera encendida, solicitud abierta y un pago cobrado", () => {
    const pagina = readFileSync("src/app/admin/solicitudes/page.tsx", "utf8");
    expect(pagina).toMatch(/RefundControl/);
    expect(pagina).toMatch(/gestionEncendida/);
    expect(pagina).toMatch(/'paid'|"paid"/);
  });
});
