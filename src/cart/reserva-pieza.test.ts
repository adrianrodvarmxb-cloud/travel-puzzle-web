import { describe, expect, it } from "vitest";
import type { Correo } from "@/proveedores/lib/correo";
import { activarCobroAuto } from "@/reservas-proveedor/prueba-db";
import { createReservasRepo } from "@/reservas-proveedor/repo";
import { solicitarReserva } from "@/reservas-proveedor/solicitar";
import { responderEnlace, type DepsResponder } from "@/reservas-proveedor/responder";
import { barrerSolicitudes } from "@/reservas-proveedor/barrido";
import { datosPendientes, enviarDatosOperador } from "@/reservas-proveedor/datos-operador";
import { piezaAbierta } from "./gestionar-viaje";
import { firmaViaje } from "./lib/enlace-viaje";
import { createCargoRepo } from "./cargo-repo";
import { cobroDeLaPieza, type CobroIO } from "./cobrar-pieza-deps";
import { estadoDePieza, resolverPieza, solicitarPiezas, viajeYProveedorDePieza } from "./reserva-pieza";
import { carritoDePrueba, FOLIO, PIEZA } from "./prueba-carrito";

const AHORA = new Date("2026-12-21T18:05:00.000Z");
const REF = `${FOLIO}-1`;
const tok = (texto: string, i: number) => [...texto.matchAll(/\/api\/reservas-proveedor\/(\S+)/g)][i][1];
const FORM = { numero: "EX-4471", nombre: "Raj Patel", fecha: "2027-03-10", hora: "", personas: "3", precio: "si" };
const siempre = () => true;

/** El viaje autorizado, con las piezas pedidas al prestador por el flujo de siempre (solicitarReserva real). */
async function montar(p: Parameters<typeof carritoDePrueba>[0] & { cobroAuto?: boolean; enabled?: boolean; banco?: "ok" | "rechaza" | "mudo"; correoFalla?: boolean } = {}) {
  const t = carritoDePrueba(p);
  if (p.cobroAuto) activarCobroAuto(t.sql);
  const reservas = createReservasRepo(t.db, { candado: siempre });
  const cargos = createCargoRepo(t.db);
  const proveedor = async (id: string) => (await t.db.all<Record<string, unknown>>(`SELECT * FROM "Proveedor" WHERE "id"=?`, id))[0] ?? null;
  const alProveedor: Correo[] = [], borradores: Correo[] = [], avisos: string[] = [], alCliente: { to: string; subject: string; text: string }[] = [], stripe: string[] = [];
  let n = 0;
  const resultados = await solicitarPiezas(FOLIO, {
    enabled: p.enabled ?? true, repo: cargos,
    solicitar: (ref) => solicitarReserva(ref, {
      repo: { ...reservas, viajeYProveedor: (r) => viajeYProveedorDePieza(r, { repo: cargos, proveedor }) },
      ahora: AHORA, secreto: "s3creto", siteUrl: "https://travelpuzzle.com.mx", nuevoId: () => `rs_${++n}`, nonce: () => `n-${n}`,
      enviar: async (c) => { alProveedor.push(c); return "<m1@resend.dev>"; },
      dejarBorrador: async (c) => { borradores.push(c); return { id: "b-1" }; },
      avisarPO: async (a, x) => { avisos.push(`${a}\n${x}`); }, candado: siempre, origen: "tarjeta autorizada del carrito, sin retención",
    }),
  });
  const io: CobroIO = {
    enviar: async (m) => { if (p.correoFalla) throw new Error("resend 500"); alCliente.push(m); },
    cobrar: async (c) => { stripe.push(`cargo:${c.customer}:${c.paymentMethod}:${c.montoMxn}:${c.folio}:${c.itemId}`); if (p.banco === "mudo") throw new Error("timeout"); return p.banco === "rechaza" ? { ok: false } : { ok: true, paymentIntent: "pi_3QcargoOK" }; },
    sesionPago: async (params) => { stripe.push(`sesion:${params.mode}:${params["line_items[0][price_data][unit_amount]"]}:${params.expires_at}`); return "https://checkout.stripe.com/c/pay/cs_test_pieza"; },
    siteUrl: "https://travelpuzzle.com.mx", secreto: "s3creto", now: new Date("2026-12-23T09:30:00.000Z"),
  };
  const pieza = { enabled: p.enabled ?? true, repo: cargos, cobro: cobroDeLaPieza(cargos, io), now: io.now };
  const responder = (): DepsResponder => ({
    repo: reservas, ahora: io.now, secreto: "s3creto", avisarPO: async (a, x) => { avisos.push(`${a}\n${x}`); },
    viaje: { estado: async (ref) => estadoDePieza(ref, cargos), aplicarCambio: async () => false },
    resolucion: {
      cobroAuto: (id) => reservas.cobroAuto(id), settle: async () => { throw new Error("una pieza del carrito no tiene retención que capturar"); },
      cliente: { cliente: (ref) => reservas.cliente(ref), correo: async () => { throw new Error("no debe salir el correo de la retención"); }, logoUrl: "" },
      pieza: (s, e, auto) => resolverPieza(s, e, auto, pieza),
    },
  });
  const solicitudes = () => t.sql.prepare(`SELECT * FROM "ReservaSolicitud"`).all() as Record<string, unknown>[];
  return { ...t, resultados, alProveedor, borradores, avisos, alCliente, stripe, responder, solicitudes, reservas, pieza, cargos };
}

describe("pieza del carrito: se pide al prestador por el flujo de reservas-proveedor (REQ-11701)", () => {
  it("REQ-11701: cada pieza autorizada pasa por solicitarReserva; la del prestador con correo sale, la de API no se pide aquí", async () => {
    const t = await montar();
    expect(t.resultados).toEqual([{ ref: REF, resultado: "enviada" }, { ref: `${FOLIO}-2`, resultado: "sin_proveedor" }]);
    expect(t.solicitudes()).toHaveLength(1);
    expect(t.solicitudes()[0]).toMatchObject({ ref: REF, proveedorId: "exotic-escapes", estado: "enviada" });
    const c = t.alProveedor[0];
    expect(c.subject).toContain(`[TP-${REF}]`);
    expect(c.text).toContain("Rajastán 8 días");
    expect(c.text).toContain("2027-03-10");
    expect(c.text).not.toMatch(/48[,.]?500|ana@example\.com|4242/); // ni montos, ni correo, ni tarjeta del cliente
  });

  it("REQ-11701: mismo gate B: con el proveedor en «aprobacion» queda en la bandeja para el «sí» del PO y nada sale directo", async () => {
    const t = await montar({ reservaModo: "aprobacion", aprobadasPrevias: 0 });
    expect(t.resultados[0]).toEqual({ ref: REF, resultado: "borrador" });
    expect(t.alProveedor).toEqual([]);
    expect(t.borradores).toHaveLength(1);
    expect(t.solicitudes()[0]).toMatchObject({ estado: "pendiente_aprobacion" });
  });

  it("REQ-11701: con el proveedor apagado no se pide nada", async () => {
    const t = await montar({ reservaModo: "apagado" });
    expect(t.resultados[0].resultado).toBe("apagado");
    expect(t.solicitudes()).toEqual([]);
  });

  it("REQ-11701: con CART_CHECKOUT_ON apagada, sin autorizar o sin personas guardadas no se pide nada", async () => {
    expect((await montar({ enabled: false })).resultados).toEqual([]);
    expect((await montar({ estado: "pendiente" })).resultados).toEqual([]);
    const t = await montar({ sinPersonas: true });
    expect(t.resultados[0].resultado).toBe("sin_solicitud");
    expect(t.solicitudes()).toEqual([]);
  });

  it("REQ-11701: repetir el aviso de Stripe no duplica la solicitud", async () => {
    const t = await montar();
    const proveedor = async () => (await t.db.all<Record<string, unknown>>(`SELECT * FROM "Proveedor"`))[0];
    const r = await solicitarReserva(REF, { repo: { ...t.reservas, viajeYProveedor: (x) => viajeYProveedorDePieza(x, { repo: t.cargos, proveedor }) }, ahora: AHORA, secreto: "s", siteUrl: "https://x", nuevoId: () => "rs_9", nonce: () => "n9",
      enviar: async () => "<m2>", avisarPO: async () => {}, candado: siempre });
    expect(r).toBe("duplicada");
  });
});

const viajeros = () => Object.fromEntries(Array.from({ length: 9 }, (_, i) => [[`pasaporte_${i + 1}_nombre`, "Ana Pérez"], [`pasaporte_${i + 1}_numero`, "G1234567"], [`pasaporte_${i + 1}_nacionalidad`, "Mexicana"], [`pasaporte_${i + 1}_vence`, "2031-05-01"]]).flat());

describe("REQ-11732: datos que pide el prestador, desde el viaje autorizado y sin cuenta", () => {
  it("REQ-11732: con el enlace firmado salen por el hilo de la reserva, sin guardarse; sin la firma, nada", async () => {
    const t = await montar();
    const t1 = await firmaViaje("s3creto", FOLIO);
    const d = { repo: t.reservas, piezaAbierta: (r: string, x: unknown) => piezaAbierta(r, x, { repo: t.cargos, secreto: "s3creto" }), ahora: AHORA,
      enviar: async (c: Correo) => { t.alProveedor.push(c); return "<m2@tp>"; }, avisarPO: async (a: string, x: string) => { t.avisos.push(`${a}\n${x}`); } };
    expect((await datosPendientes(REF, { t: t1 }, d))?.faltantes).toEqual(["pasaporte"]);
    for (const quien of [{ t: "x" }, "ana@example.com"]) expect(await datosPendientes(REF, quien, d)).toBeNull();
    expect(await enviarDatosOperador(REF, { t: t1 }, { consiento: "si", ...viajeros() }, d)).toEqual({ r: "ok" });
    expect(t.alProveedor.at(-1)).toMatchObject({ inReplyTo: "<m1@resend.dev>" });
    expect(t.alProveedor.at(-1)!.text).toContain("Pasaportes: \n1. Ana Pérez · G1234567 · Mexicana · vence 2031-05-01");
    expect(JSON.stringify(t.solicitudes()) + t.avisos.join()).not.toContain("G1234567");
    expect(await datosPendientes(REF, { t: t1 }, d)).toBeNull(); // una sola vez
  });
});

describe("pieza del carrito: al confirmar el prestador se cobra con cobrarPieza (REQ-11701)", () => {
  it("REQ-11701: «Confirmo» con cobro automático → correo al cliente, un cargo off_session por el monto autorizado y cargo «cobrado»", async () => {
    const t = await montar({ cobroAuto: true });
    const p = await responderEnlace(tok(t.alProveedor[0].text, 0), FORM, t.responder());
    expect(p.status).toBe(200);
    expect(t.solicitudes()[0]).toMatchObject({ estado: "confirmada", confirmacionProveedor: "EX-4471" });
    expect(t.alCliente.map((m) => m.subject)).toEqual(["Exotic Escapes confirmó Rajastán 8 días: vamos a cobrar $48,500.00 MXN", "Pagado: Rajastán 8 días, $48,500.00 MXN"]);
    expect(t.alCliente[0].text).toMatch(new RegExp(`arma-tu-viaje\\?autorizado=${FOLIO}&t=[0-9a-f]{64}`)); // condición 7
    expect(t.alCliente[0]).toMatchObject({ to: "ana@example.com", subject: "Exotic Escapes confirmó Rajastán 8 días: vamos a cobrar $48,500.00 MXN" });
    expect(t.alCliente[0].text).toContain("•••• 4242");
    expect(t.alCliente[0].text).toContain("como lo autorizaste el 21 dic 2026");
    expect(t.stripe).toEqual([`cargo:cus_QwErTy123:pm_1QabcDEF:48500:${FOLIO}:${PIEZA}`]);
    expect(t.cargo()).toMatchObject({ estado: "cobrado", intentos: 1, paymentIntent: "pi_3QcargoOK" });
    expect(t.avisos.at(-1)).toContain("se cobraron MXN $48,500");
  });

  it("REQ-11701: el banco rechaza → un solo intento, cargo «rechazado» y enlace de pago de 24 h al cliente por el monto de la pieza", async () => {
    const t = await montar({ cobroAuto: true, banco: "rechaza" });
    await responderEnlace(tok(t.alProveedor[0].text, 0), FORM, t.responder());
    expect(t.cargo()).toMatchObject({ estado: "rechazado", intentos: 1, cobradoAt: null });
    expect(t.stripe).toHaveLength(2);
    const limite = Math.floor(new Date("2026-12-24T09:30:00.000Z").getTime() / 1000);
    const [, modo, centavos, vence] = t.stripe[1].split(":");
    expect([modo, centavos]).toEqual(["payment", "4850000"]);
    expect(Number(vence)).toBeLessThanOrEqual(limite);
    expect(Number(vence)).toBeGreaterThan(limite - 600);
    expect(t.alCliente[1].subject).toBe("Tu banco no autorizó el cargo por Rajastán 8 días");
    expect(t.alCliente[1].text).toContain("https://checkout.stripe.com/c/pay/cs_test_pieza");
    expect(t.avisos.at(-1)).toContain("enlace para pagar");
    // un reintento del proceso no vuelve a cobrar
    expect(await resolverPieza({ ref: REF, proveedorId: "exotic-escapes" }, { estado: "confirmada", origen: "enlace" }, true, t.pieza)).toMatchObject({ tipo: "pieza" });
    expect(t.stripe).toHaveLength(2);
  });

  it("REQ-11701: Stripe no contesta → la pieza queda «cobrando», sin enlace al cliente, y el PO sabe que no debe cobrarla a mano", async () => {
    const t = await montar({ cobroAuto: true, banco: "mudo" });
    await responderEnlace(tok(t.alProveedor[0].text, 0), FORM, t.responder());
    expect(t.cargo()).toMatchObject({ estado: "cobrando", intentos: 1 });
    expect(t.stripe).toHaveLength(1);
    expect(t.alCliente).toHaveLength(1);
    expect(t.avisos.at(-1)).toContain("NO lo cobres a mano");
  });

  it("REQ-11701: si el correo de aviso no sale, no se cobra", async () => {
    const t = await montar({ cobroAuto: true, correoFalla: true });
    await responderEnlace(tok(t.alProveedor[0].text, 0), FORM, t.responder());
    expect(t.stripe).toEqual([]);
    expect(t.cargo()).toMatchObject({ estado: "pendiente", intentos: 0 });
    expect(t.avisos.at(-1)).toContain("No se cobró");
  });

  it("REQ-11701: gate C igual que siempre: sin cobro automático del proveedor no se cobra y el PO lo sabe", async () => {
    const t = await montar();
    await responderEnlace(tok(t.alProveedor[0].text, 0), FORM, t.responder());
    expect(t.solicitudes()[0]).toMatchObject({ estado: "confirmada" });
    expect(t.stripe).toEqual([]);
    expect(t.alCliente).toEqual([]);
    expect(t.cargo()).toMatchObject({ estado: "pendiente", intentos: 0 });
    expect(t.avisos.at(-1)).toContain("cobro automático está apagado");
  });

  it("REQ-11701: con CART_CHECKOUT_ON apagada no se cobra aunque el prestador confirme", async () => {
    const t = await montar({ cobroAuto: true });
    const r = await resolverPieza({ ref: REF, proveedorId: "exotic-escapes" }, { estado: "confirmada", origen: "enlace" }, true, { ...t.pieza, enabled: false });
    expect(r).toMatchObject({ tipo: "pieza" });
    expect(t.stripe).toEqual([]);
  });

  it("REQ-11701: otro prestador que el autorizado no cobra", async () => {
    const t = await montar({ cobroAuto: true });
    await resolverPieza({ ref: REF, proveedorId: "otro-proveedor" }, { estado: "confirmada", origen: "enlace" }, true, t.pieza);
    expect(t.stripe).toEqual([]);
  });

  it("REQ-11701: «No hay lugar» → el cargo queda «no_confirmada», no se cobra nada y un «Confirmo» tardío ya no cobra", async () => {
    const t = await montar({ cobroAuto: true });
    const p = await responderEnlace(tok(t.alProveedor[0].text, 1), { nombre: "Raj Patel", nota: "Sin cupo" }, t.responder());
    expect(p.status).toBe(200);
    expect(t.solicitudes()[0]).toMatchObject({ estado: "rechazada" });
    expect(t.cargo()).toMatchObject({ estado: "no_confirmada", intentos: 0, cobradoAt: null });
    expect(t.stripe).toEqual([]);
    expect(t.avisos.at(-1)).toContain("quedó sin cobro");
    await resolverPieza({ ref: REF, proveedorId: "exotic-escapes" }, { estado: "confirmada", origen: "enlace" }, true, t.pieza);
    expect(t.stripe).toEqual([]);
  });

  it("REQ-11701: el rechazo marca el cargo también sin cobro automático del proveedor", async () => {
    const t = await montar();
    await responderEnlace(tok(t.alProveedor[0].text, 1), {}, t.responder());
    expect(t.cargo()).toMatchObject({ estado: "no_confirmada" });
  });

  it("REQ-11701: si el prestador no responde y la solicitud vence, el cargo queda «no_confirmada» sin cobro", async () => {
    const t = await montar({ cobroAuto: true });
    const d = t.responder();
    await barrerSolicitudes({ repo: t.reservas, ahora: new Date("2027-03-09T12:00:00.000Z"), enviar: async () => "<m>", avisarPO: d.avisarPO, resolucion: d.resolucion });
    expect(t.solicitudes()[0]).toMatchObject({ estado: "vencida" });
    expect(t.cargo()).toMatchObject({ estado: "no_confirmada", intentos: 0 });
    expect(t.stripe).toEqual([]);
  });

  it("REQ-11701: si el cliente quitó su tarjeta, el enlace del prestador ya no confirma ni cobra", async () => {
    const t = await montar({ cobroAuto: true });
    t.sql.prepare(`UPDATE "CarritoAutorizacion" SET "tarjetaQuitadaAt"='2026-12-22T10:00:00.000Z'`).run();
    const p = await responderEnlace(tok(t.alProveedor[0].text, 0), FORM, t.responder());
    expect(p.status).toBe(410);
    expect(t.stripe).toEqual([]);
  });

  it("REQ-11701: una reserva normal (con retención) no entra por aquí", async () => {
    const t = await montar();
    expect(await resolverPieza({ ref: "SOL-20261211-ABCD", proveedorId: "exotic-escapes" }, { estado: "confirmada", origen: "enlace" }, true, t.pieza)).toBeNull();
    expect(await estadoDePieza("SOL-20261211-ABCD", t.cargos)).toBeNull();
  });
});
