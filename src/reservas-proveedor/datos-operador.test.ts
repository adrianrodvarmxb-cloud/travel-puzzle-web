// REQ-11667: con la base SQLite real (migración 0041); solo el correo al operador y el aviso al PO son de mentira.
import { describe, expect, it } from "vitest";
import type { Correo } from "@/proveedores/lib/correo";
import { dbDePrueba, sembrar } from "./prueba-db";
import { createReservasRepo } from "./repo";
import { solicitarReserva } from "./solicitar";
import { datosPendientes, enviarDatosOperador } from "./datos-operador";

const conConvenioDePrueba = () => true;
const AHORA = new Date("2026-12-11T12:00:00.000Z");
const REF = "SOL-20261211-ABCD";

const viajeros = () => Object.fromEntries(["Ana Pérez", "Luis Pérez", "Sofía Pérez"].flatMap((n, i) => [[`pasaporte_${i + 1}_nombre`, n], [`pasaporte_${i + 1}_numero`, `G123456${i}`], [`pasaporte_${i + 1}_nacionalidad`, "Mexicana"], [`pasaporte_${i + 1}_vence`, "2031-05-01"]]));

async function montar(modo = "directo") {
  const { db, sql } = dbDePrueba();
  sembrar(sql, { reservaModo: modo }); // datos obligatorios del fixture: nombres y pasaporte
  const repo = createReservasRepo(db, { candado: conConvenioDePrueba });
  const enviados: Correo[] = []; const avisos: string[] = [];
  await solicitarReserva(REF, { repo, ahora: AHORA, heldAt: AHORA, secreto: "s", siteUrl: "https://x", nuevoId: () => "rs_1", nonce: () => "n",
    enviar: async (c) => { enviados.push(c); return "<m1@tp>"; }, dejarBorrador: async () => ({ id: "b1" }), avisarPO: async () => undefined });
  const deps = { repo, piezaAbierta: async () => false, enviar: async (c: Correo) => { enviados.push(c); return "<m2@tp>"; }, avisarPO: async (a: string, t: string) => { avisos.push(`${a}\n${t}`); }, ahora: new Date("2026-12-12T08:00:00.000Z") };
  const detalle = () => JSON.parse((sql.prepare(`SELECT "detalle" FROM "ReservaSolicitud"`).all()[0] as { detalle: string }).detalle);
  return { deps, enviados, avisos, detalle };
}

describe("REQ-11667: «Datos para el operador» en Mi cuenta", () => {
  it("REQ-11667: solo el dueño del folio ve lo que falta (el pasaporte; los nombres ya vienen de la compra)", async () => {
    const t = await montar();
    expect((await datosPendientes(REF, "ANA@example.com", t.deps))?.faltantes).toEqual(["pasaporte"]);
    expect(await datosPendientes(REF, "otro@example.com", t.deps)).toBeNull();
    expect(await datosPendientes(REF, "", t.deps)).toBeNull();
  });

  it("REQ-11667: los manda por el hilo de la reserva, marca la fecha sin guardar el pasaporte y avisa al PO sin él", async () => {
    const t = await montar();
    expect(await enviarDatosOperador(REF, "ana@example.com", { consiento: "si", ...viajeros() }, t.deps)).toEqual({ r: "ok" });
    const c = t.enviados[1];
    expect(c.to).toEqual(["spain@exoticescapes.co.in"]);
    expect(c.inReplyTo).toBe("<m1@tp>");
    expect(c.text).toContain("Pasaportes: \n1. Ana Pérez · G1234560 · Mexicana · vence 2031-05-01\n2. Luis Pérez");
    expect(t.detalle().datosEnviadosAt).toBe("2026-12-12T08:00:00.000Z");
    expect(JSON.stringify(t.detalle())).not.toContain("G1234567");
    expect(t.avisos.join()).not.toContain("G1234567");
    expect(await datosPendientes(REF, "ana@example.com", t.deps)).toBeNull(); // una sola vez
    expect((await enviarDatosOperador(REF, "ana@example.com", { consiento: "si", pasaporte: "otro" }, t.deps)).r).toBe("no_encontrada");
  });

  it("REQ-11770: la reserva de 2 adultos y 1 niño pide 3 viajeros; si falta uno no sale nada", async () => {
    const t = await montar();
    expect((await datosPendientes(REF, "ana@example.com", t.deps))?.viajeros).toBe(3);
    const { pasaporte_3_numero: _, ...incompleto } = viajeros();
    expect(await enviarDatosOperador(REF, "ana@example.com", { consiento: "si", ...incompleto }, t.deps)).toEqual({ r: "invalido", campo: "pasaporte" });
    expect(t.enviados).toHaveLength(1);
  });

  it("REQ-11667: sin el dato, o con un correo ajeno, no sale nada", async () => {
    const t = await montar();
    expect(await enviarDatosOperador(REF, "ana@example.com", { consiento: "si", pasaporte: "" }, t.deps)).toEqual({ r: "invalido", campo: "pasaporte" });
    expect(await enviarDatosOperador(REF, "ana@example.com", { pasaporte: "G1234567" }, t.deps)).toEqual({ r: "invalido", campo: "consentimiento" });
    expect((await enviarDatosOperador(REF, "otro@example.com", { consiento: "si", pasaporte: "G1" }, t.deps)).r).toBe("no_encontrada");
    expect(t.enviados).toHaveLength(1);
  });

  it("REQ-11667: si la solicitud aún espera el «sí B-…» (no hay hilo), todavía no se piden", async () => {
    const t = await montar("aprobacion");
    expect(await datosPendientes(REF, "ana@example.com", t.deps)).toBeNull();
  });
});
