import { describe, it, expect, vi } from "vitest";
import { cobrarPieza as cobrar_, conciliarCargo, type CobroDeps, type Confirmacion } from "./cobrar-pieza";

type Prueba = Omit<CobroDeps, "log"> & { log: string[] };
const real = (d: Prueba): CobroDeps => ({ ...d, log: undefined });
const cobrarPieza = (d: Prueba, c: Confirmacion) => cobrar_(real(d), c);
const base = (over: Partial<Omit<CobroDeps, "log">> = {}): Prueba => {
  const log: string[] = [];
  return {
    log,
    leer: async () => ({
      folio: "TPV-1", email: "c@x.mx", idioma: "es", estado: "autorizada", customer: "cus_1", paymentMethod: "pm_1", ultimos4: "4242",
      autorizadaEl: "2026-12-21T18:04:11.000Z", lineas: [{ itemId: "a", opera: "Op", providerId: "p1", fecha: "2027-01-05", montoMxn: 1000, politica: "Gratis 24 h" }],
      servicios: { a: "Tour A" },
      cargo: { estado: "pendiente", intentos: 0, correoEnviado: false, montoMxn: 1000 },
      yaCobradas: [],
    }),
    marcarCorreo: async () => { log.push("correo-marcado"); return true; },
    marcarEnlace: async () => { log.push("enlace-marcado"); },
    apartar: async () => { log.push("apartado"); return true; },
    enviar: async (m) => { log.push(`mail:${m.subject}`); },
    cobrar: async () => { log.push("cobro"); return { ok: true, paymentIntent: "pi_1" }; },
    registrar: async (_f, _i, r) => { log.push(`reg:${r.estado}`); },
    enlacePago: async () => "https://pago/x",
    urlReserva: async (f) => `https://r/${f}`,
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
    expect(d.log.slice(1)).toEqual(["correo-marcado", "apartado", "cobro", "reg:cobrado", "mail:Pagado: Tour A, $1,000.00 MXN"]);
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
    expect(d.log.at(-2)).toMatch(/^mail:Tu banco no autorizó/);
    expect(d.log.at(-1)).toBe("enlace-marcado"); // REQ-11809: solo después de enviarlo
  });
  it("REQ-11809: si el banco rechaza y el correo falla, queda sin marcar para el barrido y no se vuelve a cobrar", async () => {
    const d = base({ cobrar: async () => { d.log.push("cobro"); return { ok: false }; }, enviar: async (m) => { if (/no autorizó/.test(m.subject)) throw new Error("smtp"); } });
    expect(await cobrarPieza(d, confirmacion)).toBe("enlace_al_cliente");
    expect(d.log).toContain("reg:rechazado");
    expect(d.log).not.toContain("enlace-marcado");
    expect(d.log.filter((x) => x === "cobro")).toHaveLength(1);
  });
  it("REQ-11701: una pieza ya intentada no se vuelve a cobrar", async () => {
    const leer = base().leer;
    const d = base({ leer: async () => ({ ...(await leer("TPV-1", "a"))!, cargo: { estado: "rechazado", intentos: 1, correoEnviado: true, montoMxn: 1000 } }) });
    const cobrar = vi.fn();
    expect(await cobrarPieza({ ...d, cobrar }, confirmacion)).toBe("enlace_al_cliente");
    expect(cobrar).not.toHaveBeenCalled();
  });
  it("REQ-11701: una pieza que su prestador no confirmó ya no se cobra", async () => {
    const leer = base().leer;
    const d = base({ leer: async () => ({ ...(await leer("TPV-1", "a"))!, cargo: { estado: "no_confirmada", intentos: 0, correoEnviado: false, montoMxn: 1000 } }) });
    expect(await cobrarPieza(d, confirmacion)).toBe("no_cobrar");
    expect(d.log).toEqual([]);
  });
  it("REQ-11701: sin autorización (o tarjeta quitada) no se cobra", async () => {
    const leer = base().leer;
    const d = base({ leer: async () => ({ ...(await leer("TPV-1", "a"))!, estado: "tarjeta_quitada" }) });
    expect(await cobrarPieza(d, confirmacion)).toBe("no_cobrar");
    expect(d.log).toEqual([]);
  });
  it("REQ-11701: si Stripe no contesta, no se registra rechazo ni se manda el enlace: el cargo pudo haber pasado", async () => {
    const d = base({ cobrar: async () => { throw new Error("timeout"); } });
    expect(await cobrarPieza(d, confirmacion)).toBe("incierto");
    expect(d.log.filter((x) => x.startsWith("reg:") || x.includes("no autorizó"))).toEqual([]);
  });
  it("REQ-11701: si otro proceso apartó el intento o el cliente quitó la pieza en ese momento, no se llama a Stripe", async () => {
    const d = base({ apartar: async () => false });
    expect(await cobrarPieza(d, confirmacion)).toBe("no_cobrar");
    expect(d.log).not.toContain("cobro");
  });
  it("REQ-11701: conciliar repite la misma llamada, registra lo que dijo Stripe y manda el comprobante", async () => {
    const leer = base().leer;
    const cobrar = vi.fn(async () => ({ ok: true, paymentIntent: "pi_9" }));
    const d = base({ cobrar, leer: async () => ({ ...(await leer("TPV-1", "a"))!, cargo: { estado: "cobrando", intentos: 1, correoEnviado: true, montoMxn: 900 } }) });
    expect(await conciliarCargo(real(d), "TPV-1", "a")).toBe("cobrado");
    expect(cobrar).toHaveBeenCalledWith({ customer: "cus_1", paymentMethod: "pm_1", montoMxn: 900, folio: "TPV-1", itemId: "a" });
    expect(d.log).toEqual(["reg:cobrado", "mail:Pagado: Tour A, $900.00 MXN"]);
    expect(await conciliarCargo(real(base()), "TPV-1", "a")).toBe("no_cobrar"); // solo lo que quedó en «cobrando»
  });
});
