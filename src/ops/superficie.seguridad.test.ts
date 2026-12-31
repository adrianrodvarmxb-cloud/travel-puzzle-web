import { describe, it, expect, vi } from "vitest";
import { limitPost } from "@/ops/lib/limite-post";
import { fechaRecibida } from "@/proveedores/lib/fecha-recibida";

const fetchEventDetailById = vi.fn(async () => ({ data: { id: 1 }, status: 200 }));
vi.mock("@/lib/api/freetour-client", () => ({ freeTourClient: { fetchEventDetailById } }));
vi.mock("@/lib/api/schemas/FTEvent.Schema", () => ({ zFTEventDetail: { parse: (d: unknown) => d } }));

describe("REQ-12468: superficie pública", () => {
  it("REQ-12468: «Autorizar y pagar» tiene tope por IP (cada envío crea un cliente en el cobrador)", async () => {
    const r = new Request("https://travelpuzzle.com.mx/api/arma-tu-viaje/autorizar", { method: "POST", headers: { "cf-connecting-ip": "203.0.113.7" } });
    expect((await limitPost(r, { limit: async () => ({ success: false }) }))?.status).toBe(429);
  });

  it("REQ-12468: repetir el detalle de una fecha no vuelve a llamar al proveedor en el mismo minuto", async () => {
    const { GET } = await import("@/app/api/freetour/event/[id]/route");
    const pedir = () => GET(new Request("https://x/api/freetour/event/987654") as never, { params: Promise.resolve({ id: "987654" }) });
    const a = await (await pedir()).json();
    const b = await (await pedir()).json();
    expect(b).toEqual(a);
    expect(fetchEventDetailById).toHaveBeenCalledTimes(1);
  });

  it("REQ-12468: un correo fechado en el futuro o con fecha ilegible cuenta como recibido ahora", () => {
    const ahora = new Date("2026-12-31T12:00:00Z");
    expect(fechaRecibida("2030-01-01T00:00:00Z", ahora)).toBe(ahora.toISOString());
    expect(fechaRecibida("no es fecha", ahora)).toBe(ahora.toISOString());
    expect(fechaRecibida(undefined, ahora)).toBe(ahora.toISOString());
    expect(fechaRecibida("2026-12-30T10:00:00Z", ahora)).toBe("2026-12-30T10:00:00.000Z");
  });
});
