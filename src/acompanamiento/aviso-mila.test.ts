import { describe, expect, it, vi } from "vitest";
import { AVISOS_MILA_POSTCOMPRA_ON, avisoMilaPostcompra, enviarAvisoMila } from "./aviso-mila";
import type { CuerpoAvisoMila } from "@/reservas-proveedor/lib/aviso-cliente";

const ENV = { MILA_AVISOS_URL: "https://mila.test/api/avisos", MILA_AVISOS_SECRET: "s" };
const C: CuerpoAvisoMila = { negocio: "travel-puzzle", folio: "SOL-20261213-AB12", estado: "confirmada", telefono: "5216184486729", idioma: "es", viaje: "City tour", confirmacion: "OX1" };

describe("REQ-11415: envío del aviso a Mila tras la compra (interruptor en código)", () => {
  it("REQ-11415: el interruptor está encendido (PO 16-12-2026) y apagado no hay envío", () => {
    expect(AVISOS_MILA_POSTCOMPRA_ON).toBe(true);
    expect(avisoMilaPostcompra(ENV, false)).toBeUndefined();
    expect(avisoMilaPostcompra({}, true)).toBeUndefined();
  });
  it("REQ-11415: encendido, POST firmado a /api/avisos/reserva con el cuerpo exacto", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ enviado: true }), { status: 200 }));
    expect(await avisoMilaPostcompra(ENV, true, f as unknown as typeof fetch)!(C)).toEqual({ enviado: true });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://mila.test/api/avisos/reserva");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer s");
    expect(JSON.parse(String(init.body))).toEqual(C);
  });
  it("REQ-11415: si Mila responde 404/503 o falla la red no lanza (sigue el correo); enviarAvisoMila sí lo reporta", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const f404 = vi.fn(async () => new Response("no", { status: 404 })) as unknown as typeof fetch;
    expect(await avisoMilaPostcompra(ENV, true, f404)!(C)).toBeNull();
    const red = vi.fn(async () => { throw new Error("red"); }) as unknown as typeof fetch;
    expect(await avisoMilaPostcompra(ENV, true, red)!(C)).toBeNull();
    await expect(enviarAvisoMila(ENV, f404)!(C)).rejects.toThrow("404");
  });
});
