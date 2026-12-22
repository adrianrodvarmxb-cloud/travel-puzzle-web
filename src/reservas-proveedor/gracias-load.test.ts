// REQ-11154: la página de gracias habla de tarjeta retenida solo cuando de verdad hay una retención.
import { describe, expect, it, vi } from "vitest";
import { cargarEstadoFolio, type GraciasIo } from "./gracias-load";

const pago = { estado: "held", centavos: 120000, checkoutUrl: null, expira: null, actualizado: new Date("2026-12-22T00:00:00Z") };
const io = (p: Awaited<ReturnType<GraciasIo["pago"]>>) => ({ pago: vi.fn(async () => p), corteEnviada: vi.fn(async () => null) });

describe("REQ-11154: sin retención no se promete «no te cobramos hasta confirmar»", () => {
  it("REQ-11154: un folio que se paga con enlace no muestra el estado de una retención", async () => {
    const x = io({ ...pago, conEnlace: true });
    expect(await cargarEstadoFolio("SOL-1", "es", x)).toEqual({ pago: null, confirmarAntesDe: null });
    expect(x.corteEnviada).not.toHaveBeenCalled();
  });
  it("REQ-11154: una reserva con tarjeta retenida sí muestra su estado y su plazo", async () => {
    const r = await cargarEstadoFolio("SOL-2", "es", io(pago));
    expect(r.pago).toMatchObject({ estado: "held", centavos: 120000 });
    expect(r.confirmarAntesDe).toBeTruthy();
  });
  it("REQ-11154: un folio sin pago (carrito, solicitud) no muestra nada de cobros", async () => {
    expect(await cargarEstadoFolio("SOL-3", "es", io(null))).toEqual({ pago: null, confirmarAntesDe: null });
  });
});
