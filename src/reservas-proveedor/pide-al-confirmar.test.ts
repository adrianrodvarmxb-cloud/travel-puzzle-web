// REQ-11871 y REQ-11872: lo que se le pide por escrito al proveedor al confirmar (Gran Lujo y Destino Colombia).
import { describe, expect, it } from "vitest";
import type { Correo } from "@/proveedores/lib/correo";
import { dbDePrueba, sembrar } from "./prueba-db";
import { createReservasRepo } from "./repo";
import { solicitarReserva } from "./solicitar";
import { responderEnlace, verEnlace, type DepsResponder } from "./responder";
import { avisarCliente } from "./resolucion";
import { barrerSolicitudes } from "./barrido";

const AHORA = new Date("2026-12-11T12:00:00.000Z");
const REF = "SOL-20261211-ABCD";
const FORM = { numero: "N-1", nombre: "Paula", fecha: "2027-03-10", hora: "09:00", personas: "3", precio: "si" };

async function enviada(proveedorId: string, tripId = "trip-1") {
  const { db, sql } = dbDePrueba();
  sembrar(sql, { reservaModo: "directo", aprobadasPrevias: 5 });
  sql.prepare(`UPDATE "Proveedor" SET "id"=?, "nombre"='Operador'`).run(proveedorId);
  sql.prepare(`UPDATE "Trip" SET "id"=?`).run(tripId);
  sql.prepare(`UPDATE "TripRequest" SET "tripId"=?`).run(tripId);
  const repo = createReservasRepo(db);
  let correo!: Correo;
  const candado = () => true;
  await solicitarReserva(REF, { repo, candado, ahora: AHORA, heldAt: AHORA, secreto: "s", siteUrl: "https://travelpuzzle.com.mx", nuevoId: () => "rs_1", nonce: () => "n",
    enviar: async (c) => { correo = c; return "<m>"; }, avisarPO: async () => {} });
  const avisos: string[] = [];
  const deps: DepsResponder = { repo, ahora: new Date("2026-12-12T08:00:00.000Z"), secreto: "s", avisarPO: async (a, t) => { avisos.push(`${a}\n${t}`); } };
  return { correo, deps, avisos, repo, token: correo.text.match(/\/api\/reservas-proveedor\/(\S+)/)![1] };
}

describe("REQ-11871: Gran Lujo de Fantástica China fija la cancelación en cada confirmación", () => {
  it("REQ-11871: la solicitud y el formulario lo piden; sin ello no confirma; con ello queda en revisión y llega al PO", async () => {
    const t = await enviada("fantastica-china", "fch-fch-l01");
    expect(t.correo.text).toContain("el importe de cancelación de esta reserva y qué partes no son reembolsables");
    expect((await verEnlace(t.token, t.deps)).html).toContain('name="cancelacion" required');
    const sin = await responderEnlace(t.token, FORM, t.deps);
    expect(sin.status).toBe(400);
    expect(sin.html).toContain("importe de cancelación");
    const con = await responderEnlace(t.token, { ...FORM, cancelacion: "30 % desde el 1 de febrero" }, t.deps);
    expect(con.status).toBe(200);
    expect(con.html).not.toContain("algo cambió"); // se le pidió el dato: no cambió nada
    expect(await t.repo.porFolio(REF)).toMatchObject({ estado: "revision", detalle: { cancelacion: "30 % desde el 1 de febrero", motivos: ["cancelacion"] } });
    expect(t.avisos[0]).toContain("Cancelación y partes no reembolsables: 30 % desde el 1 de febrero");
  });
  it("REQ-11871: con el importe ya escrito no vence al corte: no se le dice al viajero que el operador no confirmó", async () => {
    const barrer = (x: Awaited<ReturnType<typeof enviada>>) => barrerSolicitudes({ repo: x.repo, ahora: new Date("2026-12-20T12:00:00.000Z"), enviar: async () => "x", avisarPO: async () => {} });
    const t = await enviada("fantastica-china", "fch-fch-l01");
    await responderEnlace(t.token, { ...FORM, cancelacion: "30 % desde el 1 de febrero" }, t.deps);
    expect(await barrer(t)).toMatchObject({ vencidas: 0 });
    expect((await t.repo.porFolio(REF))?.estado).toBe("revision");
    expect(await barrer(await enviada("fantastica-china", "fch-fch-l01")), "sin respuesta sí vence").toMatchObject({ vencidas: 1 });
  });
  it("REQ-11871: un Tour Regular no lo pide y se confirma igual que antes", async () => {
    const t = await enviada("fantastica-china", "fch-fch-01");
    expect(t.correo.text).not.toContain("importe de cancelación");
    expect((await verEnlace(t.token, t.deps)).html).not.toMatch(/name="(cancelacion|emergencia)"/);
    expect((await responderEnlace(t.token, FORM, t.deps)).status).toBe(200);
    expect((await t.repo.porFolio(REF))?.estado).toBe("confirmada");
  });
});

describe("REQ-11872: Destino Colombia da su teléfono de emergencias en cada confirmación", () => {
  it("REQ-11872: lo pide, exige código de país, confirma y el viajero lo recibe en su comprobante", async () => {
    const t = await enviada("destino-colombia");
    expect(t.correo.text).toContain("teléfono de emergencias 24 h");
    for (const emergencia of ["", "300 123 4567"]) expect((await responderEnlace(t.token, { ...FORM, emergencia }, t.deps)).status, emergencia).toBe(400);
    expect((await responderEnlace(t.token, { ...FORM, emergencia: "+57 (300) 123-4567" }, t.deps)).status).toBe(200);
    const s = (await t.repo.porFolio(REF))!;
    expect(s).toMatchObject({ estado: "confirmada", detalle: { emergencia: { telefono: "+57 300 1234567" } } });
    const correos: { text: string }[] = [];
    await avisarCliente(s, "confirmada", { cobrado: true }, { cliente: (r) => t.repo.cliente(r), correo: async (m) => { correos.push(m); }, logoUrl: "l", siteUrl: "https://travelpuzzle.com.mx" });
    expect(correos[0].text).toContain("+57 300 1234567");
  });
});
