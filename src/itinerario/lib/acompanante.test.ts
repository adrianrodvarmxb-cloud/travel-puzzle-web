import { describe, expect, it } from "vitest";
import { paraAcompanante, ultimaFecha } from "./acompanante";
import { leerAcompanante, tokenAcompanante, venceAcompanante } from "./link";
import { itinerario } from "./view";

const dias = itinerario([{ ref: "SOL-1", titulo: "Tour", opcion: null, fecha: "2027-03-12", fechaFin: "2027-03-14", hora: "09:00", estado: "confirmada", hotel: "Hotel X", proveedor: null, operador: null, ficha: null, avisos: ["Soy tu guía"], extras: "Habitación individual (desde $1)" }], "es");

describe("acompañante", () => {
  it("REQ-12288: no ve folios, nombre, hotel ni mensajes", () => {
    const a = paraAcompanante({ nombre: "Ana", dias });
    expect(a.nombre).toBe("");
    expect(a.dias[0].piezas[0]).toMatchObject({ ref: "", hotel: null, avisos: [], extras: null, titulo: "Tour", hora: "09:00" });
  });
  it("REQ-12288: un viaje reservado después de compartir no le aparece", () => {
    expect(paraAcompanante({ nombre: "", dias }, "2027-03-10").dias).toHaveLength(0);
    expect(paraAcompanante({ nombre: "", dias }, "2027-03-21").dias).toHaveLength(1);
  });
  it("REQ-12288: el enlace vence 7 días después, no deja leer el folio y no se puede alterar", async () => {
    const vence = venceAcompanante(ultimaFecha(dias)!);
    expect(vence).toBe("2027-03-21");
    const t = await tokenAcompanante("SOL-1", vence, "s3creto");
    expect(t).not.toContain("SOL-1");
    expect(await leerAcompanante(t, "s3creto", new Date("2027-03-21T20:00:00Z"))).toEqual({ ref: "SOL-1", vence: "2027-03-21" });
    expect(await leerAcompanante(t, "", new Date("2027-03-01T00:00:00Z"))).toBeNull();
    expect(await leerAcompanante(t, "s3creto", new Date("2027-03-22T00:00:00Z"))).toBeNull();
    expect(await leerAcompanante(t, "otro", new Date("2027-03-01T00:00:00Z"))).toBeNull();
    expect(await leerAcompanante(t.slice(0, -2) + (t.endsWith("AA") ? "BB" : "AA"), "s3creto", new Date("2027-03-01T00:00:00Z"))).toBeNull();
  });
});

describe("acompañante: sin acciones del comprador", () => {
  it("REQ-12530: no lleva comprobante ni calendario (traen el folio)", () => {
    const it0 = { nombre: "Ana", dias: [{ fecha: "2027-01-02", piezas: [{ ref: "SOL-1", voucher: "/v", calendario: { google: "g?SOL-1", outlook: "o" } } as never] }] };
    expect(paraAcompanante(it0).dias[0].piezas[0]).toMatchObject({ ref: "", voucher: null, calendario: null });
  });
});
