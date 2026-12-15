import { describe, it, expect, vi } from "vitest";
import { consultarEstadoTangol } from "./consulta-estado";
import type { BookingDetailsResult } from "./lib/booking";

const det = (status: BookingDetailsResult["status"], o: Partial<BookingDetailsResult> = {}) => ({ status, bookingReference: null, bookingConfirmation: null, travelDate: null, total: null, currency: null, adu: null, child: null, inf: null, tours: [], ...o }) as BookingDetailsResult;

describe("REQ-11453: consulta de estado en Tangol con el OX primero", () => {
  it("REQ-11453: Tangol responde a SOL+OX «unknown» pero a OX solo «cancelada» → cancelada (con una sola llamada)", async () => {
    const get = vi.fn(async (q: { bookingReference?: string; bookingConfirmation?: string }) => (q.bookingReference ? det("unknown") : det("canceled", { bookingConfirmation: "OX2528" })));
    const r = await consultarEstadoTangol(get, { ref: "SOL-20261212-106D", ox: "OX2528" });
    expect(r.status).toBe("canceled");
    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith({ bookingConfirmation: "OX2528" });
  });
  it("REQ-11453: si OX solo da «unknown» o falla, reintenta con ambos y luego solo con la referencia", async () => {
    const get = vi.fn()
      .mockRejectedValueOnce(new Error("pasarela 502"))
      .mockResolvedValueOnce(det("unknown", { statusCrudo: "Anulada" }))
      .mockResolvedValueOnce(det("confirmed"));
    const log = vi.fn();
    expect((await consultarEstadoTangol(get, { ref: "SOL-1", ox: "OX1" }, log)).status).toBe("confirmed");
    expect(get.mock.calls.map((c) => c[0])).toEqual([{ bookingConfirmation: "OX1" }, { bookingReference: "SOL-1", bookingConfirmation: "OX1" }, { bookingReference: "SOL-1" }]);
    expect(log).not.toHaveBeenCalled();
  });
  it("REQ-11453: todo «unknown» → devuelve «unknown» y registra el Status crudo de cada intento", async () => {
    const get = vi.fn(async () => det("unknown", { statusCrudo: "Anulada", errorTangol: "E1 no encontrada" }));
    const log = vi.fn();
    expect((await consultarEstadoTangol(get, { ref: "SOL-1", ox: "OX1" }, log)).status).toBe("unknown");
    expect(log).toHaveBeenCalledTimes(1);
    expect(String(log.mock.calls[0][0])).toMatch(/solo OX: Status crudo "Anulada".*E1 no encontrada.*OX \+ referencia.*solo referencia/);
  });
  it("REQ-11453: una respuesta de OTRA reserva no se toma como la nuestra; si todo falla, lanza el error", async () => {
    const get = vi.fn(async () => det("canceled", { bookingConfirmation: "OX9999" }));
    expect((await consultarEstadoTangol(get, { ref: "SOL-1", ox: "OX1" }, vi.fn())).status).toBe("unknown");
    const falla = vi.fn(async () => { throw new Error("pasarela 502"); });
    await expect(consultarEstadoTangol(falla, { ref: "SOL-1", ox: "OX1" }, vi.fn())).rejects.toThrow("pasarela 502");
    expect(falla).toHaveBeenCalledTimes(3);
  });
});
