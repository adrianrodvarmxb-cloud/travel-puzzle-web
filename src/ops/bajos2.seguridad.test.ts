import { describe, expect, it, vi } from "vitest";
import { limitPost } from "./lib/limite-post";
import { startPurchase, type PurchaseDeps } from "@/octo/purchase";
import { cambiarFechaConProveedor, type DepsGestionProveedor } from "@/reservas-proveedor/gestion-cliente";

const pide = async (ruta: string, method = "POST") => {
  const limit = vi.fn(async (_: { key: string }) => ({ success: false }));
  const r = await limitPost(new Request(`https://x.mx${ruta}`, { method, headers: { "cf-connecting-ip": "1.2.3.4" } }), { limit });
  return { status: r?.status, key: limit.mock.calls[0]?.[0].key };
};

describe("REQ-12267: bajos del escaneo, tanda de topes", () => {
  it("REQ-12267 F71 y F84: autorizar el carrito y registrar búsquedas tienen tope por IP", async () => {
    expect((await pide("/api/arma-tu-viaje/autorizar")).status).toBe(429);
    expect((await pide("/api/search/event")).status).toBe(429);
  });

  it("REQ-12267 F56: las lecturas en vivo de FREETOUR comparten un tope por IP; el resto de los GET no", async () => {
    const a = await pide("/api/freetour/tours/1", "GET"), b = await pide("/api/freetour/event/2", "GET");
    expect([a.status, b.status]).toEqual([429, 429]);
    expect(a.key).toMatch(/^freetour-get:1\.2\.3\.4:\d$/);
    expect((await pide("/api/freetour/tours/1/events", "GET")).status).toBe(429);
    expect((await pide("/api/tours", "GET")).status).toBeUndefined();
  });

  it("REQ-12267 F65: el aviso de «modo de prueba» no se repite cuando ya salió", async () => {
    const sendTeam = vi.fn(async () => {});
    const d = { api: {}, stripeEnabled: true, modoPruebaConCobroReal: true, sendTeam, permitirAvisoPrueba: async () => false } as unknown as PurchaseDeps;
    expect(await startPurchase({ productId: "p", optionId: "o", date: "2027-01-01" } as never, d)).toEqual({ ok: false, code: "disabled" });
    expect(sendTeam).not.toHaveBeenCalled();
  });

  it("REQ-12267 F88: pasado el tope de cambios de fecha no se le escribe al proveedor y se avisa al PO", async () => {
    const solicitar = vi.fn(), enviar = vi.fn(), avisarPO = vi.fn(async () => {}), cambiar = vi.fn();
    const d = { repo: { todasDe: async () => [], cambiar }, ahora: new Date(), solicitar, enviar, avisarPO, permitirCambio: async () => false } as unknown as DepsGestionProveedor;
    const r = await cambiarFechaConProveedor("TP-1", { viaje: "Tour", fecha: "2027-01-01", status: "paid", nueva: { fecha: "2027-01-02", hora: null, endDate: null } }, d);
    expect(r.proveedor).toBe("error");
    expect(solicitar).not.toHaveBeenCalled();
    expect(enviar).not.toHaveBeenCalled();
    expect(cambiar).not.toHaveBeenCalled();
    expect(avisarPO).toHaveBeenCalledTimes(1);
  });
});
