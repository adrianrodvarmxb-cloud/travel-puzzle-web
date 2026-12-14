// REQ-11207 → REQ-11212 / REQ-11213: en el gestor, el PO anota la devolución del proveedor y reembolsa solo eso.
// npx vitest run src/agente/reembolso-admin.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync } from "node:fs";

const admin = vi.hoisted(() => ({ ok: true }));
const deps = vi.hoisted(() => ({ ver: vi.fn(), reembolsar: vi.fn(), marcar: vi.fn() }));
vi.mock("@/trips/deps", () => ({ requireAdmin: async () => (admin.ok ? { id: "po" } : null) }));
vi.mock("@/agente/devolucion-deps", () => ({
  verDinero: (...a: unknown[]) => deps.ver(...a),
  reembolsarDevuelto: (...a: unknown[]) => deps.reembolsar(...a),
  marcarProveedor: (...a: unknown[]) => deps.marcar(...a),
}));

const { GET, POST } = await import("@/app/api/admin/solicitudes/[id]/reembolso/route");
const proveedor = await import("@/app/api/admin/solicitudes/[id]/proveedor/route");
const env = process.env as Record<string, string | undefined>;
const ctx = (id = "s1") => ({ params: Promise.resolve({ id }) });
const req = (body?: unknown) => new Request("https://travelpuzzle.com.mx/api/admin/solicitudes/s1/x", { method: "POST", ...(body !== undefined && { body: JSON.stringify(body) }) });
beforeEach(() => { env.AGENTE_GESTION_ON = "true"; admin.ok = true; deps.ver.mockReset(); deps.reembolsar.mockReset(); deps.marcar.mockReset(); });
afterEach(() => { delete env.AGENTE_GESTION_ON; });

describe("REQ-11213: reembolso desde /admin/solicitudes", () => {
  it("REQ-11213: con AGENTE_GESTION_ON apagada no existe (404)", async () => {
    env.AGENTE_GESTION_ON = "false";
    expect((await POST(req(), ctx())).status).toBe(404);
    expect((await proveedor.POST(req({ accion: "pagado" }), ctx())).status).toBe(404);
    expect(deps.reembolsar).not.toHaveBeenCalled();
  });
  it("REQ-11213: sin sesión de ADMIN: 401 y no toca nada", async () => {
    admin.ok = false;
    expect((await POST(req(), ctx())).status).toBe(401);
    expect((await proveedor.POST(req({ accion: "pagado" }), ctx())).status).toBe(401);
    expect(deps.reembolsar).not.toHaveBeenCalled();
    expect(deps.marcar).not.toHaveBeenCalled();
  });
  it("REQ-11213: GET es solo vista previa; POST reembolsa", async () => {
    deps.ver.mockResolvedValueOnce({ etapa: "devuelto", reembolso: { ok: true, centavos: 6_000 } });
    expect((await GET(req(), ctx())).status).toBe(200);
    expect(deps.reembolsar).not.toHaveBeenCalled();
    deps.reembolsar.mockResolvedValueOnce({ ok: true, centavos: 6_000 });
    expect((await POST(req(), ctx())).status).toBe(200);
  });
  it("REQ-11213: sin devolución del proveedor: 409; Stripe falla: 502; no existe: 404; base caída: 503", async () => {
    deps.reembolsar.mockResolvedValueOnce({ ok: false, code: "sin_devolucion", motivo: "x" });
    expect((await POST(req(), ctx())).status).toBe(409);
    deps.reembolsar.mockResolvedValueOnce({ ok: false, code: "stripe_error", motivo: "x" });
    expect((await POST(req(), ctx())).status).toBe(502);
    deps.reembolsar.mockResolvedValueOnce(null);
    expect((await POST(req(), ctx("x"))).status).toBe(404);
    deps.reembolsar.mockRejectedValueOnce(new Error("D1 caída"));
    expect((await POST(req(), ctx())).status).toBe(503);
  });
});

describe("REQ-11212: el PO anota el dinero del lado del proveedor", () => {
  it("REQ-11212: valida el cuerpo y convierte MXN a centavos", async () => {
    expect((await proveedor.POST(req({ accion: "reembolsar" }), ctx())).status).toBe(400);
    expect((await proveedor.POST(req({ accion: "devuelto" }), ctx())).status).toBe(400);
    deps.marcar.mockResolvedValueOnce({ ok: true, etapa: "devuelto" });
    expect((await proveedor.POST(req({ accion: "devuelto", montoMXN: 123.45 }), ctx())).status).toBe(200);
    expect(deps.marcar.mock.calls[0]).toEqual(["s1", { accion: "devuelto", centavos: 12_345, nota: undefined }]);
  });
  it("REQ-11212: un monto inválido para la regla regresa 400 con el motivo", async () => {
    deps.marcar.mockResolvedValueOnce({ ok: false, motivo: "El monto devuelto no puede ser mayor que lo que se le cobró al cliente." });
    const r = await proveedor.POST(req({ accion: "devuelto", montoMXN: 99_999 }), ctx());
    expect(r.status).toBe(400);
    expect((await r.json()).message).toMatch(/no puede ser mayor/);
  });
  it("REQ-11212: el control se pinta con pago cobrado o reembolsado, también en solicitudes cerradas", () => {
    const pagina = readFileSync("src/app/admin/solicitudes/page.tsx", "utf8");
    expect(pagina).toMatch(/p\.status === 'paid' \|\| p\.status === 'refunded'\) && <RefundControl/);
    expect(pagina).not.toMatch(/r\.status !== 'closed' && mine\.some\(\(p\) => p\.status === 'paid'\) && <RefundControl/);
  });
});

describe("REQ-11404: casilla del PO «cancelación en plazo sin cargo → reembolso total»", () => {
  it("REQ-11404: el POST pasa la casilla solo si viene en true; sin cuerpo, como antes", async () => {
    deps.reembolsar.mockResolvedValue({ ok: true, centavos: 10_000 });
    await POST(req({ totalEnPlazo: true }), ctx());
    await POST(req(), ctx());
    await POST(req({ totalEnPlazo: "si" }), ctx());
    expect(deps.reembolsar.mock.calls).toEqual([["s1", { totalEnPlazo: true }], ["s1", { totalEnPlazo: false }], ["s1", { totalEnPlazo: false }]]);
  });
  it("REQ-11404: el control muestra la casilla explícita y manda la decisión del PO; no reembolsa solo", () => {
    const c = readFileSync("src/components/admin/RefundControl.tsx", "utf8");
    expect(c).toMatch(/Cancelación en plazo sin cargo → reembolso total/);
    expect(c).toMatch(/totalEnPlazo/);
    expect(c).not.toMatch(/useEffect\([^)]*reembolsar\(/);
  });
});
