// REQ-11335: carga de la página final (I/O por parámetro). npx vitest run src/booking/reserva-confirmada-load.test.ts
import { describe, expect, it, vi } from "vitest";
import { loadReservaEnLinea, type ReservaConfirmadaIo } from "./reserva-confirmada-load";

const req = { id: "req_1", ref: "SOL-20261212-106D", tripId: "t1", tripTitle: "Recoleta", optionName: null, date: "2026-12-15", time: "15:30", adults: 1, children: 0, infants: 0, firstName: "Adrian" };
const io = (o: Partial<ReservaConfirmadaIo> = {}): ReservaConfirmadaIo => ({
  findRequest: vi.fn(async () => req), providerOfTour: vi.fn(async () => "tangol"),
  lastPayment: vi.fn(async () => ({ status: "paid", amountCentavos: 30800 })), booking: vi.fn(async () => ({ status: "CONFIRMED", supplierReference: "OX2528" })), ...o,
});

describe("REQ-11335: carga de la reserva en línea", () => {
  it("REQ-11335: solicitud de un tour de Tangol → datos con su pago y su reserva", async () => {
    expect(await loadReservaEnLinea("SOL-20261212-106D", io())).toMatchObject({ ref: "SOL-20261212-106D", booking: { status: "CONFIRMED", supplierReference: "OX2528" }, payment: { status: "paid", amountCentavos: 30800 } });
  });
  it("REQ-11335: otro proveedor, folio inexistente o folio mal formado → null (la página de gracias sigue como hoy)", async () => {
    expect(await loadReservaEnLinea("SOL-20261212-106D", io({ providerOfTour: vi.fn(async () => "freetour") }))).toBeNull();
    expect(await loadReservaEnLinea("SOL-20261212-106D", io({ findRequest: vi.fn(async () => null) }))).toBeNull();
    const i = io();
    expect(await loadReservaEnLinea("x'; DROP", i)).toBeNull();
    expect(i.findRequest).not.toHaveBeenCalled();
  });
  it("REQ-11335: sin reserva todavía (webhook en curso) → booking null", async () => {
    expect((await loadReservaEnLinea("SOL-20261212-106D", io({ booking: vi.fn(async () => null) })))?.booking).toBeNull();
  });
});
