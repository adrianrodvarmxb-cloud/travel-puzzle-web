// REQ-11348, REQ-11349, REQ-11352 (frente #1206): cancelar o cambiar de fecha por Mila sincroniza la solicitud al proveedor
// y le escribe por su canal autorizado. SQLite real con la migración 0041 (prueba-db.ts), sin mocks de la lógica.
// npx vitest run src/reservas-proveedor/gestion-cliente.test.ts
import { describe, expect, it } from "vitest";
import type { Correo } from "@/proveedores/lib/correo";
import { dbDePrueba, sembrar } from "./prueba-db";
import { createReservasRepo } from "./repo";
import { solicitarReserva } from "./solicitar";
import { responderEnlace, verEnlace, type DepsResponder } from "./responder";
import { barrerSolicitudes } from "./barrido";
import { cancelarConProveedor, cambiarFechaConProveedor, type DepsGestionProveedor } from "./gestion-cliente";
import type { DepsResolucion } from "./resolucion";

const AHORA = new Date("2026-12-11T12:00:00.000Z");
const REF = "SOL-20261211-ABCD";
// REQ-11375: el formulario del proveedor trae la casilla «el precio se mantiene»; sin ella la confirmación va a revisión.
const FORM = { numero: "EX-4471", nombre: "Raj Patel", fecha: "2027-03-10", hora: "09:00", personas: "3", precio: "si" };
const tok = (texto: string, i: number) => [...texto.matchAll(/\/api\/reservas-proveedor\/(\S+)/g)][i][1];

async function montar(p: { enviar?: boolean; fuente?: Record<string, unknown> | null; status?: string } = {}) {
  const { db, sql } = dbDePrueba();
  sembrar(sql, { reservaModo: "directo", ...(p.fuente !== undefined && { fuente: p.fuente }) });
  if (p.status) sql.prepare(`UPDATE "TripRequest" SET "status"=?`).run(p.status);
  const repo = createReservasRepo(db);
  const enviados: Correo[] = [];
  let n = 0;
  const enviar = async (c: Correo) => { enviados.push(c); n++; return `<m${n}@resend.dev>`; };
  const base = { repo, secreto: "s3creto", siteUrl: "https://travelpuzzle.com.mx", nonce: () => `n-${n}`, enviar, avisarPO: async () => {} };
  if (p.enviar !== false) await solicitarReserva(REF, { ...base, ahora: AHORA, heldAt: AHORA, nuevoId: () => "rs_1" });
  const avisos: string[] = [];
  const dinero: string[] = [];
  const clientes: string[] = [];
  const resolucion: DepsResolucion = {
    cobroAuto: async () => true, settle: async (i) => { dinero.push(i.action); return { ok: true } as never; },
    cliente: { cliente: async () => ({ email: "ana@example.com", telefono: "5550000000", nombre: "Ana", idioma: "es", slug: null, destino: null }),
      correo: async (m) => { clientes.push(m.subject); }, logoUrl: "https://x/logo.png" },
  };
  const t1 = new Date("2026-12-12T08:00:00.000Z");
  const responder = (): DepsResponder => ({ repo, ahora: t1, secreto: "s3creto", avisarPO: async (a, t) => { avisos.push(`${a}\n${t}`); }, resolucion,
    viaje: { estado: (ref) => repo.estadoViaje(ref), aplicarCambio: (ref, c, ahora) => repo.aplicarCambioFecha(ref, c, ahora) } });
  const gestion = (): DepsGestionProveedor => ({ repo, ahora: t1, enviar, avisarPO: async (a, t) => { avisos.push(`${a}\n${t}`); },
    solicitar: (ref, cambio) => solicitarReserva(ref, { ...base, ahora: t1, nuevoId: () => "rs_2" }, cambio) });
  const filas = () => sql.prepare(`SELECT * FROM "ReservaSolicitud" ORDER BY "createdAt"`).all() as Record<string, unknown>[];
  const viaje = () => sql.prepare(`SELECT "date","time","status","notes" FROM "TripRequest"`).all()[0] as Record<string, string>;
  return { sql, repo, enviados, avisos, dinero, clientes, responder, gestion, filas, viaje, primera: () => enviados[0] };
}

const datos = { viaje: "Rajastán 8 días", fecha: "2027-03-10", hora: "09:00", status: "held" };

describe("REQ-11348: cancelar por Mila invalida la solicitud y su enlace", () => {
  it("REQ-11348: la solicitud abierta queda vencida y sin enlace; el proveedor recibe la cancelación en el hilo [TP-…] por su buzón de reservas", async () => {
    const t = await montar();
    const r = await cancelarConProveedor(REF, { ...datos, pedirDevolucion: false }, t.gestion());
    expect(r).toMatchObject({ solicitudes: { invalidadas: 1, confirmadas: 0 }, proveedor: "avisado" });
    expect(t.filas()[0]).toMatchObject({ estado: "vencida", tokenHash: null });
    expect(JSON.parse(String(t.filas()[0].detalle)).canceladaPorCliente).toBeTruthy();
    const c = t.enviados[1];
    expect(c.to).toEqual(["spain@exoticescapes.co.in"]);
    expect(c.subject).toBe("Re: [TP-SOL-20261211-ABCD] Cancelación · Rajastán 8 días");
    expect(c.inReplyTo).toBe("<m1@resend.dev>");
    expect(c.text).toMatch(/el enlace de la solicitud quedó sin efecto/);
  });

  it("REQ-11348: después, el enlace responde «ya no está vigente» (410) y no confirma, no cobra ni le avisa al viajero", async () => {
    const t = await montar();
    const token = tok(t.primera().text, 0);
    await cancelarConProveedor(REF, { ...datos, pedirDevolucion: false }, t.gestion());
    expect((await verEnlace(token, t.responder())).status).toBe(410);
    const p = await responderEnlace(token, FORM, t.responder());
    expect(p.status).toBe(410);
    expect(p.html).toContain("ya no está vigente");
    expect(t.filas()[0].estado).toBe("vencida");
    expect(t.dinero).toEqual([]);
    expect(t.clientes).toEqual([]);
  });

  it("REQ-11348: si el viaje ya está cerrado (cancelado) aunque la solicitud siga abierta, el enlace da 410, la invalida y avisa al PO; sin cobro ni aviso al viajero", async () => {
    const t = await montar();
    t.sql.prepare(`UPDATE "TripRequest" SET "status"='closed'`).run();
    const p = await responderEnlace(tok(t.primera().text, 0), FORM, t.responder());
    expect(p.status).toBe(410);
    expect(t.filas()[0]).toMatchObject({ estado: "vencida", tokenHash: null });
    expect(t.dinero).toEqual([]);
    expect(t.clientes).toEqual([]);
    expect(t.avisos.join("\n")).toMatch(/respondió una reserva ya cancelada/);
  });

  it("REQ-11348: una confirmada queda marcada como cancelada por el viajero y se le pide al proveedor darla de baja (y la devolución según sus términos)", async () => {
    const t = await montar();
    await responderEnlace(tok(t.primera().text, 0), FORM, t.responder());
    const r = await cancelarConProveedor(REF, { ...datos, status: "paid", pedirDevolucion: true }, t.gestion());
    expect(r).toMatchObject({ solicitudes: { confirmadas: 1 }, proveedor: "avisado" });
    expect(t.filas()[0].estado).toBe("confirmada");
    expect(t.enviados.at(-1)!.text).toMatch(/cuánto devuelven y cuándo/);
    expect(t.enviados.at(-1)!.text).not.toMatch(/\$\s?\d|MXN/);
  });
});

describe("REQ-11352: cancelaciones y cambios solo por el canal autorizado", () => {
  it("REQ-11352: sin solicitud guardada y con config válida, sale al buzón de reservas con [TP-…] en el asunto (hilo nuevo), nunca al correo comercial", async () => {
    const t = await montar({ enviar: false });
    const r = await cancelarConProveedor(REF, { ...datos, status: "paid", pedirDevolucion: false }, t.gestion());
    expect(r.proveedor).toBe("avisado");
    expect(t.enviados[0].to).toEqual(["spain@exoticescapes.co.in"]);
    expect(t.enviados[0].subject).toBe("[TP-SOL-20261211-ABCD] Cancelación · Rajastán 8 días");
    expect(t.enviados[0].inReplyTo).toBeUndefined();
  });

  it("REQ-11352: con config inválida (caso Exotic: la fuente no autoriza el buzón) no sale nada y el PO recibe el aviso con el motivo", async () => {
    const t = await montar({ enviar: false, fuente: { tipo: "correo_acordado", referencia: "correo sin buzón confirmado", fecha: "2026-11-19", canal: "correo", correos: [] } });
    const r = await cancelarConProveedor(REF, { ...datos, status: "paid", pedirDevolucion: false }, t.gestion());
    expect(r.proveedor).toBe("sin_canal");
    expect(t.enviados).toEqual([]);
    expect(t.avisos[0]).toMatch(/avísale al proveedor \(Mila no pudo\)/);
    expect(t.avisos[0]).toMatch(/correo de reservas no autorizado por la fuente/);
  });

  it("REQ-11352: si nunca la conoció (sin solicitud y sin cobro ni retención), no se le escribe", async () => {
    const t = await montar({ enviar: false });
    const r = await cancelarConProveedor(REF, { ...datos, status: "quoted", pedirDevolucion: false }, t.gestion());
    expect(r.proveedor).toBe("no_hace_falta");
    expect(t.enviados).toEqual([]);
  });
});

describe("REQ-11349: cambio de fecha = cambio pedido al proveedor", () => {
  const nueva = { fecha: "2027-03-12", hora: "09:00", endDate: null };

  it("REQ-11349: invalida la solicitud vieja, pide una nueva con la fecha nueva en el mismo hilo y NO toca la fecha del viaje", async () => {
    const t = await montar();
    const viejo = tok(t.primera().text, 0);
    const r = await cambiarFechaConProveedor(REF, { ...datos, nueva }, t.gestion());
    expect(r.proveedor).toBe("pedido");
    const [a, b] = t.filas();
    expect(a).toMatchObject({ estado: "vencida", tokenHash: null });
    expect(b).toMatchObject({ estado: "enviada" });
    const det = JSON.parse(String(b.detalle));
    expect(det.fecha).toBe("2027-03-12");
    expect(det.cambioDeFecha).toMatchObject({ desde: "2027-03-10" });
    const c = t.enviados[1];
    expect(c.subject).toBe("[TP-SOL-20261211-ABCD] Cambio de fecha · Rajastán 8 días · Privado");
    expect(c.inReplyTo).toBe("<m1@resend.dev>");
    expect(c.text).toMatch(/fecha anterior: 2027-03-10 09:00/);
    expect(c.idempotencyKey).toMatch(/cambio-2027-03-12$/);
    expect(t.viaje().date).toBe("2027-03-10");
    expect((await responderEnlace(viejo, FORM, t.responder())).status).toBe(410);
  });

  it("REQ-11349: cuando el proveedor confirma la nueva, se graba la fecha nueva; no se mueve dinero y el viajero recibe la confirmación", async () => {
    const t = await montar();
    await cambiarFechaConProveedor(REF, { ...datos, nueva }, t.gestion());
    const p = await responderEnlace(tok(t.enviados[1].text, 0), { ...FORM, fecha: "2027-03-12" }, t.responder());
    expect(p.status).toBe(200);
    expect(t.filas()[1].estado).toBe("confirmada");
    expect(t.viaje().date).toBe("2027-03-12");
    expect(t.viaje().notes).toMatch(/Cambio de fecha confirmado por el proveedor \(EX-4471\): 2027-03-10 → 2027-03-12/);
    expect(t.dinero).toEqual([]);
    expect(t.clientes).toHaveLength(1);
  });

  it("REQ-11349: si no hay lugar en la nueva fecha, se conserva la original: sin liberar, sin «la cancelamos» al viajero, aviso al PO", async () => {
    const t = await montar();
    await cambiarFechaConProveedor(REF, { ...datos, nueva }, t.gestion());
    const p = await responderEnlace(tok(t.enviados[1].text, 1), { nombre: "Raj", nota: "lleno" }, t.responder());
    expect(p.status).toBe(200);
    expect(t.viaje().date).toBe("2027-03-10");
    expect(t.dinero).toEqual([]);
    expect(t.clientes).toEqual([]);
    expect(t.avisos.join("\n")).toMatch(/sin lugar en la nueva fecha[\s\S]*se queda en la fecha original \(2027-03-10\)/);
  });

  it("REQ-11349: si la petición de cambio vence, no se libera nada ni se le avisa «vencida» al viajero", async () => {
    const t = await montar();
    await cambiarFechaConProveedor(REF, { ...datos, nueva }, t.gestion());
    const avisos: string[] = [];
    const r = await barrerSolicitudes({ repo: t.repo, ahora: new Date("2026-12-20T00:00:00Z"), enviar: async () => "x", avisarPO: async (a, x) => { avisos.push(`${a}\n${x}`); },
      resolucion: t.responder().resolucion });
    expect(r.vencidas).toBe(1);
    expect(t.dinero).toEqual([]);
    expect(t.clientes).toEqual([]);
    expect(avisos.join("\n")).toMatch(/venció el cambio de fecha/);
  });

  it("REQ-11349: sin flujo de solicitud (proveedor apagado), el cambio sale por su canal autorizado como correo y el PO aplica la fecha cuando respondan", async () => {
    const { db, sql } = dbDePrueba();
    sembrar(sql, { reservaModo: "apagado" });
    const repo = createReservasRepo(db);
    const enviados: Correo[] = []; const avisos: string[] = [];
    const r = await cambiarFechaConProveedor(REF, { ...datos, status: "paid", nueva }, { repo, ahora: AHORA, enviar: async (c) => { enviados.push(c); return "<x>"; }, avisarPO: async (a) => { avisos.push(a); },
      solicitar: (ref, cambio) => solicitarReserva(ref, { repo, ahora: AHORA, secreto: "s", siteUrl: "https://x", nonce: () => "n", nuevoId: () => "rs", enviar: async () => "<y>", avisarPO: async () => {} }, cambio) });
    expect(r.proveedor).toBe("avisado");
    expect(enviados[0].subject).toBe("[TP-SOL-20261211-ABCD] Cambio de fecha · Rajastán 8 días");
    expect(enviados[0].text).toMatch(/del 2027-03-10 09:00 al 2027-03-12 09:00/);
    expect(avisos[0]).toMatch(/cambio de fecha pedido al proveedor/);
  });
});
