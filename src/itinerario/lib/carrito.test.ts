import { describe, expect, it } from "vitest";
import type { AutorizacionLeida } from "@/cart/cargo-repo";
import { piezasDeCarrito } from "./carrito";

const FOLIO = "TPV-20261225-0A1B2C3D";
const linea = (itemId: string, fecha = "2027-01-05") => ({ itemId, opera: "Travel Puzzle", providerId: "tangol", fecha, montoMxn: 100, politica: "" });
const cargo = (estado: string) => ({ estado, intentos: 0, correoEnviado: false, montoMxn: 100 });
const aut = (p: Partial<AutorizacionLeida> = {}): AutorizacionLeida => ({
  folio: FOLIO, email: "a@b.c", idioma: "es", estado: "autorizada", customer: "cus", paymentMethod: "pm", ultimos4: "4242", autorizadaAt: null,
  lineas: [linea("u1")], servicios: { u1: "Glaciar" }, cargos: {}, ...p,
});

describe("itinerario: compras del carrito", () => {
  it("REQ-12495: cada pieza sale con su folio, nombre, fecha y prestador", () => {
    expect(piezasDeCarrito([aut()], new Map(), "2027-01-01")).toEqual([
      { ref: `${FOLIO}-1`, titulo: "Glaciar", fecha: "2027-01-05", estado: "pendiente", proveedor: "tangol", operador: null, ruta: null },
    ]);
  });
  it("REQ-12495: cobrada o confirmada por el operador = confirmada", () => {
    expect(piezasDeCarrito([aut({ cargos: { u1: cargo("cobrado") as never } })], new Map(), "2027-01-01")[0].estado).toBe("confirmada");
    const sol = new Map([[`${FOLIO}-1`, { proveedor: "Operador X" }]]);
    expect(piezasDeCarrito([aut()], sol, "2027-01-01")[0]).toMatchObject({ estado: "confirmada", operador: "Operador X" });
  });
  it("REQ-12495: quitada, sin lugar, sin pago o sin tarjeta = cancelada", () => {
    for (const e of ["quitada", "no_confirmada", "no_pagada"]) expect(piezasDeCarrito([aut({ cargos: { u1: cargo(e) as never } })], new Map(), "2027-01-01")[0].estado).toBe("cancelada");
    expect(piezasDeCarrito([aut({ estado: "tarjeta_quitada" })], new Map(), "2027-01-01")[0].estado).toBe("cancelada");
  });
  it("REQ-12495: lo que el titular canceló se ve cancelado aunque ya se haya cobrado", () => {
    expect(piezasDeCarrito([aut({ cargos: { u1: cargo("cobrado") as never } })], new Map(), "2027-01-01", new Set([`${FOLIO}-1`]))[0].estado).toBe("cancelada");
  });
  it("REQ-12529: la pieza lleva la ruta de su ficha, para foto y punto de encuentro", () => {
    expect(piezasDeCarrito([aut({ fichas: { u1: "/tours/glaciar" } })], new Map(), "2027-01-01")[0].ruta).toBe("/tours/glaciar");
  });
  it("REQ-12495: sin autorizar no es compra; lo ya pasado no sale", () => {
    expect(piezasDeCarrito([aut({ estado: "pendiente" })], new Map(), "2027-01-01")).toEqual([]);
    expect(piezasDeCarrito([aut({ lineas: [linea("u1", "2026-12-01")] })], new Map(), "2027-01-01")).toEqual([]);
  });
});
