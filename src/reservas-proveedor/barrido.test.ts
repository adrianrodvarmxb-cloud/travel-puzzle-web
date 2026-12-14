import { describe, expect, it } from "vitest";
import type { Correo } from "@/proveedores/lib/correo";
import type { Borrador } from "@/proveedores/lib/borradores";
import { dbDePrueba, sembrar } from "./prueba-db";
import { createReservasRepo } from "./repo";
import { solicitarReserva } from "./solicitar";
import { barrerSolicitudes, type DepsBarrido } from "./barrido";

const AHORA = new Date("2026-12-11T12:00:00.000Z"); // corte de Exotic (48 h): 2026-12-13T12:00Z
const REF = "SOL-20261211-ABCD";
const H = 3_600_000;

async function preparar(modo: "directo" | "aprobacion") {
  const { db, sql } = dbDePrueba();
  sembrar(sql, { reservaModo: modo });
  const repo = createReservasRepo(db);
  await solicitarReserva(REF, { repo, ahora: AHORA, heldAt: AHORA, secreto: "s", siteUrl: "https://travelpuzzle.com.mx", nuevoId: () => "rs_1", nonce: () => "n",
    enviar: async () => "<m1@resend.dev>", dejarBorrador: async () => ({ id: "b-1" }), avisarPO: async () => {} });
  const enviados: Correo[] = [];
  const avisos: string[] = [];
  let borrador: Pick<Borrador, "estado" | "mensajeId" | "enviadoEn"> | null = { estado: "programado", mensajeId: null, enviadoEn: null };
  const correr = (horas: number) => barrerSolicitudes({
    repo, ahora: new Date(AHORA.getTime() + horas * H), enviar: async (c) => { enviados.push(c); return "x"; },
    borrador: async () => borrador, avisarPO: async (a, t) => { avisos.push(`${a}\n${t}`); },
  } satisfies DepsBarrido);
  const fila = () => sql.prepare(`SELECT * FROM "ReservaSolicitud"`).all()[0] as Record<string, unknown>;
  const aprobadas = () => (sql.prepare(`SELECT "aprobadasPrevias" AS n FROM "Proveedor"`).all()[0] as { n: number }).n;
  return { correr, enviados, avisos, fila, aprobadas, setBorrador: (b: typeof borrador) => { borrador = b; } };
}

describe("recordatorios y vencimiento en el cron (REQ-11265)", () => {
  it("REQ-11265: antes de la mitad no hace nada; a la mitad manda el recordatorio en el mismo hilo, una sola vez", async () => {
    const t = await preparar("directo");
    expect(await t.correr(10)).toMatchObject({ recordatorios: 0, vencidas: 0 });
    expect(await t.correr(24)).toMatchObject({ recordatorios: 1, escaladas: 0 });
    expect(t.enviados[0]).toMatchObject({ to: ["spain@exoticescapes.co.in"], inReplyTo: "<m1@resend.dev>", subject: "Re: [TP-SOL-20261211-ABCD] Recordatorio · Rajastán 8 días · Privado" });
    expect(t.fila()).toMatchObject({ estado: "recordada", recordatorios: 1 });
    expect(await t.correr(25)).toMatchObject({ recordatorios: 0 });
    expect(t.avisos).toEqual([]);
  });

  it("REQ-11265: 2 h antes del corte, último recordatorio y aviso al PO para escalar con el contacto del expediente", async () => {
    const t = await preparar("directo");
    await t.correr(24);
    expect(await t.correr(46)).toMatchObject({ recordatorios: 1, escaladas: 1 });
    expect(t.enviados[1].text).toContain("Último recordatorio");
    expect(t.avisos[0]).toContain("+91 98 0000 0000 (Raj)");
  });

  it("REQ-11265: al corte queda 'vencida', el enlace deja de servir y avisa al PO sin liberar dinero", async () => {
    const t = await preparar("directo");
    expect(await t.correr(48)).toMatchObject({ vencidas: 1 });
    expect(t.fila()).toMatchObject({ estado: "vencida", tokenHash: null });
    expect(t.avisos[0]).toContain("venció sin respuesta");
    expect(t.avisos[0]).toContain("No se cobró ni se liberó nada");
    expect(await t.correr(49)).toMatchObject({ vencidas: 0 });
  });
});

describe("el «sí B-…» del PO manda la solicitud (REQ-11267)", () => {
  it("REQ-11267: mientras el borrador espera, la solicitud espera; al salir pasa a 'enviada' con su Message-ID y suma una aprobación", async () => {
    const t = await preparar("aprobacion");
    expect(await t.correr(1)).toMatchObject({ aprobadas: 0 });
    expect(t.fila().estado).toBe("pendiente_aprobacion");
    t.setBorrador({ estado: "enviado", mensajeId: "<b1@resend.dev>", enviadoEn: "2026-12-11T14:00:00.000Z" });
    expect(await t.correr(2)).toMatchObject({ aprobadas: 1 });
    expect(t.fila()).toMatchObject({ estado: "enviada", messageId: "<b1@resend.dev>", enviadaAt: "2026-12-11T14:00:00.000Z" });
    expect(t.aprobadas()).toBe(1);
    expect(await t.correr(3)).toMatchObject({ aprobadas: 0 });
    expect(t.aprobadas()).toBe(1);
  });

  it("REQ-11267: si el PO cancela el borrador, la solicitud queda 'vencida' y se le avisa que no se pidió", async () => {
    const t = await preparar("aprobacion");
    t.setBorrador({ estado: "cancelado", mensajeId: null, enviadoEn: null });
    expect(await t.correr(1)).toMatchObject({ vencidas: 1 });
    expect(t.avisos[0]).toContain("no se le pidió la reserva");
    expect(t.aprobadas()).toBe(0);
  });
});
