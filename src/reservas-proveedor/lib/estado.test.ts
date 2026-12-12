import { describe, expect, it } from "vitest";
import { confirmar, ESTADOS, FINALES, motivosRevision, puedeTransitar, transitar, type Confirmacion, type Pedido } from "./estado";

const pedido: Pedido = { fecha: "2027-03-10", hora: "09:00", personas: 2, puntoEncuentro: "Hotel Kunlun" };
const ok: Confirmacion = { numeroConfirmacion: "FC-7781", confirmadoPor: "Zhou Fan", fecha: "2027-03-10", hora: "9:00", personas: 2, puntoEncuentro: "hotel kunlun" };

describe("estados de la solicitud (REQ-11257)", () => {
  it("REQ-11257: transiciones válidas e inválidas", () => {
    expect(puedeTransitar("pendiente_aprobacion", "enviada")).toBe(true);
    expect(puedeTransitar("enviada", "recordada")).toBe(true);
    expect(puedeTransitar("recordada", "vencida")).toBe(true);
    expect(puedeTransitar("revision", "confirmada")).toBe(true);
    expect(puedeTransitar("pendiente_aprobacion", "confirmada")).toBe(false);
    expect(puedeTransitar("enviada", "pendiente_aprobacion")).toBe(false);
    for (const f of FINALES) for (const e of ESTADOS) expect(puedeTransitar(f, e)).toBe(false);
    expect(transitar("confirmada", "rechazada")).toEqual({ ok: false, motivo: "transicion_invalida" });
    expect(transitar("enviada", "rechazada")).toEqual({ ok: true, estado: "rechazada", motivos: [] });
  });

  it("REQ-11257: confirma solo con número, nombre y fecha, hora, personas y punto iguales", () => {
    expect(confirmar("enviada", pedido, ok)).toEqual({ ok: true, estado: "confirmada", motivos: [] });
    expect(confirmar("recordada", pedido, ok).ok && confirmar("recordada", pedido, ok)).toMatchObject({ estado: "confirmada" });
  });

  it("REQ-11257: sin número o sin nombre, o con datos distintos → revisión (nunca confirmada)", () => {
    expect(confirmar("enviada", pedido, { ...ok, numeroConfirmacion: "  " })).toEqual({ ok: true, estado: "revision", motivos: ["sin_numero"] });
    expect(motivosRevision(pedido, { ...ok, confirmadoPor: "" })).toEqual(["sin_nombre"]);
    expect(motivosRevision(pedido, { ...ok, fecha: "2027-03-11" })).toEqual(["fecha"]);
    expect(motivosRevision(pedido, { ...ok, hora: "10:00" })).toEqual(["hora"]);
    expect(motivosRevision(pedido, { ...ok, hora: null })).toEqual(["hora"]);
    expect(motivosRevision(pedido, { ...ok, personas: 3 })).toEqual(["personas"]);
    expect(motivosRevision(pedido, { ...ok, puntoEncuentro: "Aeropuerto" })).toEqual(["punto"]);
    expect(motivosRevision({ ...pedido, hora: null, puntoEncuentro: null }, { ...ok, hora: "11:00", puntoEncuentro: null })).toEqual([]);
  });

  it("REQ-11257: no se puede confirmar algo que aún espera el «sí» del PO ni algo ya cerrado", () => {
    expect(confirmar("pendiente_aprobacion", pedido, ok)).toEqual({ ok: false, motivo: "transicion_invalida" });
    expect(confirmar("vencida", pedido, ok)).toEqual({ ok: false, motivo: "transicion_invalida" });
  });
});
