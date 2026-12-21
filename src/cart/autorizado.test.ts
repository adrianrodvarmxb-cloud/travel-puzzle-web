import { describe, expect, it, vi } from "vitest";
import { registrarAutorizacion, type AutorizadoDeps, type AutorizacionGuardada } from "./autorizado";

const a: AutorizacionGuardada = {
  folio: "TPV-1", email: "ana@example.com", setupSessionId: "cs_v1", estado: "pendiente", idioma: "es", textoVersion: "2026-12-21",
  lineas: [{ itemId: "a|2027-01-10", opera: "Tangol", providerId: "tangol", fecha: "2027-01-10", montoMxn: 1000, politica: "Gratis hasta 24 h antes" }],
  servicios: { "a|2027-01-10": "Tango show" }, totalMxn: 1000,
};
const ev = { folio: "TPV-1", sessionId: "cs_v1", setupIntent: "seti_1" };

function deps(over: Partial<AutorizadoDeps> = {}) {
  const d: AutorizadoDeps = {
    leer: async () => a,
    tarjeta: async () => ({ paymentMethod: "pm_1", ultimos4: "1234" }),
    marcar: vi.fn(async () => true),
    enviar: vi.fn(async () => {}),
    urlReserva: async (f) => `https://travelpuzzle.com.mx/arma-tu-viaje?autorizado=${f}&t=firma`,
    now: new Date("2026-12-21T20:00:00Z"),
    ...over,
  };
  return d;
}

describe("registrar la autorización del viaje (dictamen 21-12-2026)", () => {
  it("REQ-11701: condición 5, guarda la tarjeta, crea un cargo pendiente por pieza y manda el comprobante con piezas, montos y cuándo se cobra", async () => {
    const d = deps();
    expect(await registrarAutorizacion(ev, d)).toBe(true);
    expect(d.marcar).toHaveBeenCalledWith("TPV-1", { paymentMethod: "pm_1", ultimos4: "1234" }, d.now, [{ itemId: "a|2027-01-10", montoMxn: 1000 }]);
    const m = (d.enviar as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(m.to).toBe("ana@example.com");
    expect(m.text).toContain("•••• 1234");
    expect(m.text).toContain("- Tango show · opera Tangol · 10 ene 2027 · $1,000.00 MXN · Gratis hasta 24 h antes. Se cobra al confirmar el prestador, a más tardar el 10 ene 2027.");
    expect(m.text).toContain("Total máximo: $1,000.00 MXN.");
    expect(m.text).toContain("cuando quieras aquí: https://travelpuzzle.com.mx/arma-tu-viaje?autorizado=TPV-1&t=firma"); // condición 7
    expect(m.text).toContain("Folio TPV-1 · texto 2026-12-21 · idioma es.");
  });

  it("REQ-11701: un aviso repetido, de otra sesión o de una autorización ya registrada no hace nada", async () => {
    for (const d of [deps({ leer: async () => ({ ...a, estado: "autorizada" }) }), deps({ leer: async () => ({ ...a, setupSessionId: "otra" }) }), deps({ leer: async () => null }), deps({ marcar: vi.fn(async () => false) })]) {
      expect(await registrarAutorizacion(ev, d)).toBe(false);
      expect(d.enviar).not.toHaveBeenCalled();
    }
  });

  it("REQ-11701: si Stripe no devuelve la tarjeta, el error sube (Stripe reintenta) y no se marca nada", async () => {
    const d = deps({ tarjeta: async () => null });
    await expect(registrarAutorizacion(ev, d)).rejects.toThrow();
    expect(d.marcar).not.toHaveBeenCalled();
  });
});
