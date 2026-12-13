import { describe, it, expect, vi } from "vitest";

// REQ-11293: cableado de requireAdmin con los encabezados reales de la petición (la regla pura está en lib/admin.test.ts).
const h = vi.hoisted(() => ({ map: new Map<string, string>() }));
vi.mock("next/headers", () => ({ headers: async () => ({ get: (k: string) => h.map.get(k) ?? null }) }));
vi.mock("@/lib/auth", () => ({ auth: async () => ({ user: { id: "u1", role: "ADMIN" } }) }));
vi.mock("@/lib/prisma", () => ({ getPrisma: () => ({ user: { findUnique: async () => ({ role: "ADMIN" }) } }) }));
vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: () => ({ env: {} }) }));

const { requireAdmin } = await import("./deps");

describe("REQ-11293: requireAdmin revisa el origen de la petición", () => {
  it("REQ-11293: sesión ADMIN y Origin del mismo host → sí", async () => {
    h.map = new Map([["host", "travelpuzzle.com.mx"], ["origin", "https://travelpuzzle.com.mx"]]);
    expect(await requireAdmin()).toBe(true);
  });
  it("REQ-11293: sesión ADMIN sin Origin (abrir el gestor) → sí", async () => {
    h.map = new Map([["host", "travelpuzzle.com.mx"]]);
    expect(await requireAdmin()).toBe(true);
  });
  it("REQ-11293: sesión ADMIN con Origin de otro sitio o de un subdominio → no", async () => {
    for (const o of ["https://otro-sitio.com", "https://pasarela.travelpuzzle.com.mx", "null"]) {
      h.map = new Map([["host", "travelpuzzle.com.mx"], ["origin", o]]);
      expect(await requireAdmin()).toBe(false);
    }
  });
});
