import { describe, it, expect, vi } from "vitest";
import { confirmarCambioFecha, notificarCambio, runVigilanciaTangol, type VigilanciaDeps } from "./vigilancia";

const reserva = { ref: "SOL-1", fecha: "2026-12-20", confirmacion: "OX2528", tourTitle: "City tour", firstName: "Ana", email: "ana@example.com", language: "es" };
function deps(remoto: { status: "confirmed" | "canceled" | "unknown"; travelDate: string | null }, o: Partial<VigilanciaDeps> = {}) {
  const marks = new Set<string>();
  const d: VigilanciaDeps = {
    enabled: true, now: new Date("2026-12-12T14:00:00Z"), logoUrl: "https://tp.test/l.png", adminUrl: "https://tp.test/admin/solicitudes",
    listConfirmadas: vi.fn(async () => [reserva, { ...reserva, ref: "SOL-2", fecha: "2027-02-01" }]),
    details: vi.fn(async () => remoto), sentKinds: vi.fn(async () => new Set(marks)), markSent: vi.fn(async (r: string, k: string) => void marks.add(`${r}|${k}`)),
    avisarPO: vi.fn(async () => undefined), sendCustomer: vi.fn(async () => undefined), ...o,
  };
  return { d, marks };
}

describe("REQ-11362: vigilancia diaria de reservas de Tangol (GetBookingDetails, solo lectura)", () => {
  it("REQ-11362: si Tangol la canceló, avisa al PO y al cliente una sola vez; solo consulta los próximos 14 días", async () => {
    const t = deps({ status: "canceled", travelDate: null });
    expect(await runVigilanciaTangol(t.d)).toEqual({ checked: 1, changed: 1, failed: 0 });
    expect(t.d.details).toHaveBeenCalledTimes(1);
    expect(t.d.avisarPO).toHaveBeenCalledWith(expect.objectContaining({ subject: expect.stringContaining("CANCELADA") }));
    expect(t.d.sendCustomer).toHaveBeenCalledWith(expect.objectContaining({ to: "ana@example.com", subject: expect.stringContaining("Cambio en tu reserva") }));
    expect(await runVigilanciaTangol(t.d)).toEqual({ checked: 1, changed: 0, failed: 0 });
    expect(t.d.avisarPO).toHaveBeenCalledTimes(1);
  });
  it("REQ-11362: sin cambio no avisa; apagada (sin Tangol) no consulta", async () => {
    const t = deps({ status: "confirmed", travelDate: "2026-12-20" });
    expect(await runVigilanciaTangol(t.d)).toEqual({ checked: 1, changed: 0, failed: 0 });
    expect(t.d.avisarPO).not.toHaveBeenCalled();
    const off = deps({ status: "canceled", travelDate: null }, { enabled: false });
    expect(await runVigilanciaTangol(off.d)).toEqual({ checked: 0, changed: 0, failed: 0 });
    expect(off.d.details).not.toHaveBeenCalled();
  });
  it("REQ-11362: si la consulta falla, cuenta el fallo y no marca", async () => {
    const t = deps({ status: "canceled", travelDate: null }, { details: vi.fn(async () => { throw new Error("502"); }) });
    expect(await runVigilanciaTangol(t.d)).toEqual({ checked: 1, changed: 0, failed: 1 });
    expect(t.marks.size).toBe(0);
  });
});

describe("REQ-11419: la vigilancia consulta por el número OX y deja la base CANCELLED", () => {
  it("REQ-11419: consulta con la confirmación OX (por folio Tangol responde «unknown») y marca OctoBooking CANCELLED", async () => {
    const marcarCancelada = vi.fn(async () => true);
    const t = deps({ status: "canceled", travelDate: null }, { marcarCancelada });
    await runVigilanciaTangol(t.d);
    expect(t.d.details).toHaveBeenCalledWith("SOL-1", "OX2528");
    expect(marcarCancelada).toHaveBeenCalledWith(expect.objectContaining({ ref: "SOL-1" }));
  });
  it("REQ-11419: un cambio de fecha no marca la base; si marcar falla, el aviso ya salió y no cuenta como falla", async () => {
    const marcarCancelada = vi.fn(async () => true);
    await runVigilanciaTangol(deps({ status: "confirmed", travelDate: "2026-12-21" }, { marcarCancelada }).d);
    expect(marcarCancelada).not.toHaveBeenCalled();
    const roto = deps({ status: "canceled", travelDate: null }, { marcarCancelada: vi.fn(async () => { throw new Error("D1"); }) });
    expect(await runVigilanciaTangol(roto.d)).toEqual({ checked: 1, changed: 1, failed: 0 });
  });
});

describe("REQ-12533: la vigilancia con varios proveedores", () => {
  it("REQ-12533: el aviso al PO nombra al proveedor de la reserva", async () => {
    const t = deps({ status: "confirmed", travelDate: "2026-12-22" }, { listConfirmadas: vi.fn(async () => [{ ...reserva, proveedor: "Big Bus" }]) });
    await runVigilanciaTangol(t.d);
    expect(t.d.avisarPO).toHaveBeenCalledWith(expect.objectContaining({ subject: expect.stringContaining("Big Bus cambió la fecha") }));
  });
  it("REQ-12533: si la fecha regresa a la reservada, queda marcada sin escribirle otra vez al cliente", async () => {
    const t = deps({ status: "confirmed", travelDate: "2026-12-20" });
    t.marks.add("SOL-1|viaje_vigilancia_fecha_2026-12-22");
    await runVigilanciaTangol(t.d);
    expect(t.marks.has("SOL-1|viaje_vigilancia_fecha_2026-12-20")).toBe(true);
    expect(t.d.sendCustomer).not.toHaveBeenCalled();
  });
});

describe("REQ-12533: fecha confirmada por el equipo", () => {
  it("REQ-12533: escribe al viajero en su idioma y deja la marca que lee el itinerario", async () => {
    const t = deps({ status: "unknown", travelDate: null });
    await notificarCambio({ ...reserva }, { tipo: "fecha", nueva: "2026-12-23" }, t.d);
    expect(t.d.sendCustomer).toHaveBeenCalledWith(expect.objectContaining({ to: reserva.email }));
    expect(t.marks.has(`${reserva.ref}|viaje_vigilancia_fecha_2026-12-23`)).toBe(true);
  });
});

describe("REQ-12533: confirmarCambioFecha", () => {
  it("REQ-12533: avisa una sola vez y no escribe si la fecha es la reservada", async () => {
    const t = deps({ status: "unknown", travelDate: null });
    expect(await confirmarCambioFecha({ ...reserva }, reserva.fecha, t.d)).toBe("sin_cambio");
    expect(await confirmarCambioFecha({ ...reserva }, "2026-12-23", t.d)).toBe("avisado");
    expect(await confirmarCambioFecha({ ...reserva }, "2026-12-23", t.d)).toBe("sin_cambio");
    expect(t.d.sendCustomer).toHaveBeenCalledTimes(1);
  });
});
