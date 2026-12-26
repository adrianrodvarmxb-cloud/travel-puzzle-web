import { describe, expect, it } from "vitest";
import type { ViajeVista } from "./gestionar-viaje";
import type { ServerCartLine } from "./lib/server-store";
import { estadosAutorizadas, estadosDeSolicitudes, plazoEnFrase, type SolicitudDeLinea } from "./reservas-linea";

const linea = (o: Partial<ServerCartLine> = {}): ServerCartLine => ({ ref: "in-wrl-m01", date: "2027-01-10", adults: 2, children: 0, kind: "experiencia", provider: "inca-world", title: "Cusco", quote: false, amount: 1, currency: "USD", addedAt: "2026-12-21", ...o });
const sol = (o: Partial<SolicitudDeLinea> = {}): SolicitudDeLinea => ({ ref: "SOL-20261226-AB12", tripCode: "IN-WRL-M01", date: "2027-01-10", pago: "held", pagoAt: "2026-12-26T10:00:00Z", proveedor: null, ...o });
const estados = (lines: ServerCartLine[], filas: SolicitudDeLinea[], email: string | null = "Ana@X.mx") =>
  estadosDeSolicitudes(lines, email, "es", { solicitudes: async (e) => (e === "ana@x.mx" ? filas : []), corte: async () => "2026-12-31T18:00:00Z" });
const uno = async (o: Partial<SolicitudDeLinea>, l = linea()) => (await estados([l], [sol(o)]))["in-wrl-m01|2027-01-10"]?.estado ?? null;

describe("REQ-12398: en qué va cada pieza ya pedida", () => {
  it("REQ-12398: con la tarjeta retenida se está confirmando, con su fecha límite y el enlace a su reserva", async () => {
    const r = (await estados([linea()], [sol()]))["in-wrl-m01|2027-01-10"];
    expect(r).toMatchObject({ estado: "confirmando", href: "/mi-cuenta/reservas#SOL-20261226-AB12" });
    expect(r.plazo).toMatch(/^jueves 31 de diciembre/);
  });

  it("REQ-12398: pagada = reservada; por API solo cuando el proveedor da su número", async () => {
    expect(await uno({ pago: "paid" })).toBe("reservado");
    expect(await uno({ pago: "paid", proveedor: "ON_HOLD" })).toBe("confirmando");
    expect(await uno({ pago: "paid", proveedor: "CONFIRMED" })).toBe("reservado");
    expect(await uno({ pago: "paid" }, linea({ provider: "tangol" }))).toBe("confirmando");
  });

  it("REQ-12398: sin tarjeta, liberada, devuelta o cancelada por el proveedor se puede volver a elegir", async () => {
    for (const pago of [null, "pending", "released", "refunded", "expired"]) expect(await uno({ pago })).toBeNull();
    expect(await uno({ pago: "paid", proveedor: "CANCELLED" })).toBeNull();
  });

  it("REQ-12398: solo cuenta la misma experiencia, la misma fecha y el correo de quien entró", async () => {
    expect(await uno({ tripCode: "OTRO" })).toBeNull();
    expect(await uno({ date: "2027-01-11" })).toBeNull();
    expect(await estados([linea()], [sol()], null)).toEqual({});
    expect(await estados([linea()], [sol()], "otro@x.mx")).toEqual({});
  });

  it("REQ-12398: Tangol se reconoce por el nombre de su ficha", async () => {
    const l = linea({ ref: "tangol-900", provider: "tangol", ficha: { path: "/tours/lago-escondido" } });
    expect((await estados([l], [sol({ tripCode: "lago-escondido", pago: "paid", proveedor: "CONFIRMED" })]))["tangol-900|2027-01-10"].estado).toBe("reservado");
  });

  it("REQ-12398: la fecha va sin coma dentro de la frase, y sin fecha no se inventa", () => {
    expect(plazoEnFrase("2026-12-31T18:00:00Z", "es")).not.toContain(",");
    expect(plazoEnFrase(null, "es")).toBeNull();
  });
});

describe("REQ-12398: en qué va lo autorizado en el carrito", () => {
  const pieza = (itemId: string, estado: ViajeVista["piezas"][number]["estado"]) => ({ itemId, servicio: "x", opera: "y", fecha: "2027-01-10", montoMxn: 1, politica: "z", estado, quitable: false });
  it("REQ-12398: cobrado = reservado; pendiente o rechazado = confirmando; lo quitado vuelve a quedar por elegir", () => {
    const v = { folio: "TPV-1", t: "f", estado: "autorizado" as const, ultimos4: "4242", totalMxn: 1, piezas: [pieza("a", "cobrado"), { ...pieza("b", "pendiente"), plazo: "jueves 31" }, pieza("c", "rechazado"), pieza("d", "quitada"), pieza("e", "no_confirmada")] };
    const r = estadosAutorizadas([v], "es");
    expect(Object.entries(r).map(([k, x]) => [k, x.estado])).toEqual([["a", "reservado"], ["b", "confirmando"], ["c", "confirmando"]]);
    expect(r.a.href).toBe("/arma-tu-viaje?autorizado=TPV-1&t=f#viaje-TPV-1");
    expect(r.b.plazo).toBe("jueves 31");
    expect(r.c.nota).toContain("Tu banco no autorizó");
  });
});
