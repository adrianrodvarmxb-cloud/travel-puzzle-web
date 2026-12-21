import { describe, it, expect, vi } from "vitest";
import { cobrarPieza, type CobroDeps } from "./cobrar-pieza";

const base = (over: Partial<CobroDeps> = {}): CobroDeps & { log: string[] } => {
  const log: string[] = [];
  return {
    log,
    leer: async () => ({
      folio: "TPV-1", email: "c@x.mx", estado: "autorizada", customer: "cus_1", paymentMethod: "pm_1", ultimos4: "4242",
      autorizadaEl: "21-12-2026", lineas: [{ itemId: "a", opera: "Op", providerId: "p1", fecha: "2027-01-05", montoMxn: 1000, politica: "Gratis 24 h" }],
      servicios: { a: "Tour A" },
      cargo: { estado: "pendiente", intentos: 0, correoEnviado: false },
      yaCobradas: [],
    }),
    marcarCorreo: async () => { log.push("correo-marcado"); return true; },
    enviar: async (m) => { log.push(`mail:${m.subject}`); },
    cobrar: async () => { log.push("cobro"); return { ok: true, paymentIntent: "pi_1" }; },
    registrar: async (_f, _i, r) => { log.push(`reg:${r.estado}`); },
    enlacePago: async () => "https://pago/x",
    urlReserva: "https://r/1",
    now: new Date("2027-01-01T12:00:00Z"),
    ...over,
  };
};
const confirmacion = { folio: "TPV-1", itemId: "a", montoMxn: 1000, fecha: "2027-01-05", providerId: "p1", prestador: "Op" };

describe("cobrarPieza", () => {
  it("REQ-11701: avisa por correo antes del cargo y cobra una sola vez", async () => {
    const d = base();
    expect(await cobrarPieza(d, confirmacion)).toBe("cobrado");
    expect(d.log[0]).toMatch(/^mail:Op confirmó Tour A/);
    expect(d.log.slice(1)).toEqual(["correo-marcado", "cobro", "reg:cobrado"]);
  });
  it("REQ-11701: sin el correo enviado no se cobra", async () => {
    const d = base({ enviar: async () => { throw new Error("smtp"); } });
    expect(await cobrarPieza(d, confirmacion)).toBe("no_cobrar");
    expect(d.log).not.toContain("cobro");
  });
  it("REQ-11701: monto mayor, otra fecha u otro prestador no se cobran", async () => {
    for (const c of [{ montoMxn: 1001 }, { fecha: "2027-01-06" }, { providerId: "p2" }]) {
      const d = base();
      expect(await cobrarPieza(d, { ...confirmacion, ...c })).toBe("no_cobrar");
      expect(d.log).toEqual([]);
    }
  });
  it("REQ-11701: si el banco rechaza, no reintenta y manda el enlace de pago de 24 h", async () => {
    const d = base({ cobrar: async () => { d.log.push("cobro"); return { ok: false }; } });
    expect(await cobrarPieza(d, confirmacion)).toBe("enlace_al_cliente");
    expect(d.log.filter((x) => x === "cobro")).toHaveLength(1);
    expect(d.log).toContain("reg:rechazado");
    expect(d.log.at(-1)).toMatch(/^mail:Tu banco no autorizó/);
  });
  it("REQ-11701: una pieza ya intentada no se vuelve a cobrar", async () => {
    const leer = base().leer;
    const d = base({ leer: async () => ({ ...(await leer("TPV-1", "a"))!, cargo: { estado: "rechazado", intentos: 1, correoEnviado: true } }) });
    const cobrar = vi.fn();
    expect(await cobrarPieza({ ...d, cobrar }, confirmacion)).toBe("enlace_al_cliente");
    expect(cobrar).not.toHaveBeenCalled();
  });
  it("REQ-11701: una pieza que su prestador no confirmó ya no se cobra", async () => {
    const leer = base().leer;
    const d = base({ leer: async () => ({ ...(await leer("TPV-1", "a"))!, cargo: { estado: "no_confirmada", intentos: 0, correoEnviado: false } }) });
    expect(await cobrarPieza(d, confirmacion)).toBe("no_cobrar");
    expect(d.log).toEqual([]);
  });
  it("REQ-11701: sin autorización (o tarjeta quitada) no se cobra", async () => {
    const leer = base().leer;
    const d = base({ leer: async () => ({ ...(await leer("TPV-1", "a"))!, estado: "tarjeta_quitada" }) });
    expect(await cobrarPieza(d, confirmacion)).toBe("no_cobrar");
    expect(d.log).toEqual([]);
  });
});
