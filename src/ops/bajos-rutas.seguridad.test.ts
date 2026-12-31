import { describe, it, expect, vi } from "vitest";

const m = vi.hoisted(() => ({
  card: vi.fn(async () => null), place: vi.fn(async () => null),
  findMany: vi.fn(), link: vi.fn(() => new Promise<"sent">(() => {})), waitUntil: vi.fn(),
}));
vi.mock("@/map/load", () => ({ loadMapCities: async () => [{ cityId: 1 }, { cityId: 0, place: "sitio" }], loadCityCard: m.card, loadPlaceCard: m.place }));
vi.mock("@/cache/edge", () => ({ cached: (_k: string, _p: unknown, load: () => unknown) => load(), cacheKey: () => "k", backgroundOf: () => m.waitUntil }));
vi.mock("@/lib/prisma", () => ({
  getPrisma: () => ({ tripRequest: { findMany: m.findMany }, payment: { findMany: async () => [] }, trip: { findMany: async () => [] }, tour: { findMany: async () => [] } }),
  getD1: () => { throw new Error("sin D1"); },
}));
vi.mock("@/app/api/agente/respuesta", () => ({ puerta: () => null, sinCache: {} }));
vi.mock("@/agente/cliente-extra", () => ({ clienteExtraDeps: async () => ({}), enriquecerCliente: async (b: unknown) => b }));
vi.mock("@/trips/password", () => ({ requestPasswordLink: m.link }));
vi.mock("@/trips/deps", () => ({ passwordDeps: async () => ({}) }));

describe("REQ-12267: hallazgos bajos en rutas", () => {
  it("REQ-12267: una ciudad o lugar que no está en el mapa no lee la tarjeta de la base", async () => {
    const { NextRequest } = await import("next/server");
    const { GET } = await import("@/app/api/map/cities/route");
    const get = (q: string) => GET(new NextRequest(`https://x.test/api/map/cities?${q}`));
    expect((await get("cityId=999999")).status).toBe(404);
    expect((await get("place=inventado")).status).toBe(404);
    expect(m.card).not.toHaveBeenCalled();
    expect(m.place).not.toHaveBeenCalled();
    await get("cityId=1");
    await get("place=sitio");
    expect(m.card).toHaveBeenCalledTimes(1);
    expect(m.place).toHaveBeenCalledTimes(1);
  });

  it("REQ-12267: la búsqueda por teléfono no se corta en las solicitudes recientes", async () => {
    vi.stubEnv("AGENTE_CLIENTES_ON", "true");
    const fila = { id: "vieja", ref: "SOL-1", tripTitle: "T", kind: "solicitud", status: "new", date: "2027-01-01", endDate: null, optionName: null, adults: 1, children: 0, infants: 0, email: "a@b.test", phone: "+52 55 1234 5678" };
    m.findMany.mockImplementation(async (a: { take?: number; where?: unknown }) => (a.where ? [fila] : [...Array(2500).fill({ id: "otra", phone: "+52 55 0000 0000" }), fila].slice(0, a.take)));
    const { NextRequest } = await import("next/server");
    const { GET } = await import("@/app/api/agente/cliente/route");
    const r = await GET(new NextRequest("https://x.test/api/agente/cliente?telefono=5512345678"));
    expect(await r.json()).toMatchObject({ ok: true, via: "telefono" });
    vi.unstubAllEnvs();
  });

  it("REQ-12267: el enlace de contraseña responde sin esperar el envío", async () => {
    const { POST } = await import("@/app/api/admin/contrasena/enlace/route");
    const r = await POST(new Request("https://x.test", { method: "POST", body: JSON.stringify({ email: "a@b.co" }) }));
    expect(r.status).toBe(200);
    expect(m.waitUntil).toHaveBeenCalledTimes(1);
  });
});
