// REQ-11317, REQ-11318, REQ-11319: flujo completo con la base SQLite real (migración 0041) y settleHold real; solo Stripe,
// Mila y el correo son de mentira (registran lo que se les pide).
import { describe, expect, it } from "vitest";
import type { Correo } from "@/proveedores/lib/correo";
import { settleHold, type HeldPayment, type SettleDeps } from "@/payments/settle";
import { activarCobroAuto, dbDePrueba, sembrar } from "./prueba-db";
import { createReservasRepo } from "./repo";

// REQ-11438: estas pruebas revisan la mecánica del cobro automático; el proveedor de prueba se trata como si tuviera
// convenio firmado, revisión del abogado y cuenta verificada. El candado real se prueba en src/proveedores/lib/publicacion.test.ts.
const conConvenioDePrueba = () => true;
import { solicitarReserva } from "./solicitar";
import { procesarRespuestaCorreo, responderEnlace, type DepsResponder } from "./responder";
import { barrerSolicitudes } from "./barrido";
import type { DepsAvisoCliente, DepsResolucion } from "./resolucion";
import type { CuerpoAvisoMila } from "./lib/aviso-cliente";

const AHORA = new Date("2026-12-11T12:00:00.000Z"); // corte de Exotic (48 h): 2026-12-13T12:00Z
const REF = "SOL-20261211-ABCD";
const H = 3_600_000;
const FORM = { numero: "EX-4471", nombre: "Raj Patel", fecha: "2027-03-10", hora: "09:00", personas: "3", precio: "si" }; // REQ-11375: marca «el precio se mantiene»
const tok = (texto: string, i: number) => [...texto.matchAll(/\/api\/reservas-proveedor\/(\S+)/g)][i][1];

type Mila = { enviado: boolean; motivo?: string } | "falla";

/** Solicitud enviada de verdad; Stripe con $45,000 retenidos (más del tope de $20,000 de decideCapture). */
async function montar(p: { idioma?: string; cobroAuto?: boolean; mila?: Mila; telefono?: string; liberarAlInstante?: boolean; stripeFalla?: boolean; modo?: "directo" | "aprobacion" } = {}) {
  const { db, sql } = dbDePrueba();
  sembrar(sql, { reservaModo: p.modo ?? "directo" });
  if (p.cobroAuto) activarCobroAuto(sql); // REQ-11664
  if (p.telefono !== undefined) sql.prepare(`UPDATE "TripRequest" SET "phone"=?`).run(p.telefono);
  else sql.prepare(`UPDATE "TripRequest" SET "phone"='+52 55 1234 5678'`).run();
  if (p.idioma) sql.prepare(`UPDATE "TripRequest" SET "language"=?`).run(p.idioma); // REQ-11895
  const repo = createReservasRepo(db, { candado: conConvenioDePrueba });

  const stripe: string[] = [];
  const correosCliente: { to: string; subject: string; text: string }[] = [];
  const mila: CuerpoAvisoMila[] = [];
  let estadoPago: "held" | "paid" | "released" = "held";
  const held: HeldPayment = {
    payment: { id: "pay_1", paymentIntent: "pi_1", amountCentavos: 4_500_000, originalAmount: 45_000, originalCurrency: "MXN", kind: "total" },
    request: { id: "req-1", ref: REF, tripTitle: "Rajastán 8 días", email: "ana@example.com", firstName: "Ana", date: "2027-03-10", adults: 2, children: 1, infants: 0 },
  };
  const settleDeps: SettleDeps = {
    enabled: true, now: AHORA, siteUrl: "https://travelpuzzle.com.mx", logoUrl: "https://travelpuzzle.com.mx/brand/logo-tp-oscuro.png",
    findHeld: async () => (estadoPago === "held" ? held : null),
    capture: async (pi, c, k) => { if (p.stripeFalla) throw new Error("card_declined"); stripe.push(`capture ${pi} ${c} ${k}`); },
    cancel: async (pi, k) => { if (p.stripeFalla) throw new Error("timeout"); stripe.push(`cancel ${pi} ${k}`); },
    markCaptured: async () => { const ok = estadoPago === "held"; estadoPago = "paid"; return ok; },
    markReleased: async () => { const ok = estadoPago === "held"; estadoPago = "released"; return ok; },
    setRequestStatus: async () => undefined,
    sendCustomer: async (m) => { correosCliente.push({ to: m.to, subject: m.subject, text: m.text }); },
    sendTeam: async () => undefined,
  };
  const cliente: DepsAvisoCliente = {
    cliente: (ref) => repo.cliente(ref),
    datosObligatorios: (id) => repo.datosObligatorios(id),
    mila: async (c) => { mila.push(c); if (p.mila === "falla") throw new Error("avisos/reserva 503"); return { ok: true, ...(p.mila ?? { enviado: true }) }; },
    correo: async (m) => { correosCliente.push({ to: m.to, subject: m.subject, text: m.text }); },
    logoUrl: "https://travelpuzzle.com.mx/brand/logo-tp-oscuro.png",
  };
  const resolucion: DepsResolucion = { cobroAuto: (id) => repo.cobroAuto(id), settle: (i) => settleHold(i, settleDeps), cliente, liberarAlInstante: p.liberarAlInstante };

  let correo!: Correo;
  const res = await solicitarReserva(REF, { repo, ahora: AHORA, heldAt: AHORA, secreto: "s3creto", siteUrl: "https://travelpuzzle.com.mx", nuevoId: () => "rs_1", nonce: () => "n-1",
    enviar: async (c) => { correo = c; return "<m1@resend.dev>"; }, dejarBorrador: async () => ({ id: "b-1" }), avisarPO: async () => {}, cliente });
  const avisos: string[] = [];
  const deps = (): DepsResponder => ({ repo, ahora: new Date("2026-12-12T08:00:00.000Z"), secreto: "s3creto", avisarPO: async (a, t) => { avisos.push(`${a}\n${t}`); }, resolucion });
  const barrer = (horas: number, borrador: { estado: "enviado" | "programado"; mensajeId: string | null; enviadoEn: string | null } = { estado: "programado", mensajeId: null, enviadoEn: null }) =>
    barrerSolicitudes({ repo, ahora: new Date(AHORA.getTime() + horas * H), enviar: async () => "x", borrador: async () => borrador, avisarPO: async (a, t) => { avisos.push(`${a}\n${t}`); }, resolucion });
  const fila = () => sql.prepare(`SELECT * FROM "ReservaSolicitud"`).all()[0] as Record<string, unknown>;
  return { res, correo, confirmar: () => tok(correo.text, 0), rechazar: () => tok(correo.text, 1), deps, barrer, avisos, stripe, correosCliente, mila, fila, pago: () => estadoPago };
}

describe("gate C: «Confirmo» válido por el enlace (REQ-11317, parte de REQ-11153)", () => {
  it("REQ-11153 REQ-11317: con cobroAuto=1 cobra lo retenido SIN tope ($45,000) y al PO le llega el aviso con folio, proveedor, número y monto", async () => {
    const t = await montar({ cobroAuto: true });
    await responderEnlace(t.confirmar(), FORM, t.deps());
    expect(t.fila().estado).toBe("confirmada");
    expect(t.stripe).toEqual(["capture pi_1 4500000 capture_pay_1"]);
    expect(t.pago()).toBe("paid");
    expect(t.avisos).toHaveLength(1);
    expect(t.avisos[0]).toContain("Cobro automático TP-SOL-20261211-ABCD: Exotic Escapes · MXN $45,000");
    expect(t.avisos[0]).toContain("Número de confirmación: EX-4471");
    expect(t.avisos[0]).not.toContain("No se cobró ni se liberó nada");
  });

  it("REQ-11317: con cobroAuto=0 (como los 8 hoy) no toca Stripe y el aviso dice «el proveedor confirmó, cobra desde el panel»", async () => {
    const t = await montar({ cobroAuto: false });
    await responderEnlace(t.confirmar(), FORM, t.deps());
    expect(t.fila().estado).toBe("confirmada");
    expect(t.stripe).toEqual([]);
    expect(t.pago()).toBe("held");
    expect(t.avisos[0]).toContain("El proveedor confirmó, cobra desde el panel");
  });

  it("REQ-11317: si la captura falla, aviso al PO con el error y sin reintentos", async () => {
    const t = await montar({ cobroAuto: true, stripeFalla: true });
    await responderEnlace(t.confirmar(), FORM, t.deps());
    expect(t.pago()).toBe("held");
    expect(t.avisos).toHaveLength(1);
    expect(t.avisos[0]).toContain("Falló el cobro automático TP-SOL-20261211-ABCD");
    expect(t.avisos[0]).toContain("No se pudo cobrar: Stripe rechazó la captura. Se reintentó 3 veces");
  });

  it("REQ-11317: un «Confirmo» con diferencias queda 'revision' y nunca cobra, aunque cobroAuto=1", async () => {
    const t = await montar({ cobroAuto: true });
    await responderEnlace(t.confirmar(), { ...FORM, personas: "2" }, t.deps());
    expect(t.fila().estado).toBe("revision");
    expect(t.stripe).toEqual([]);
    expect(t.mila.filter((m) => m.estado !== "recibida")).toEqual([]);
  });
});

describe("gate D firmado «B y luego A» (hoy B; A con liberarAlInstante): rechazo y vencimiento (REQ-11318, parte de REQ-11153)", () => {
  it("REQ-11153 REQ-11318: «No hay lugar» por el enlace con cobroAuto=1 → libera al instante y avisa al PO", async () => {
    const t = await montar({ cobroAuto: true, liberarAlInstante: true });
    await responderEnlace(t.rechazar(), { nombre: "Raj" }, t.deps());
    expect(t.fila().estado).toBe("rechazada");
    expect(t.stripe).toEqual(["cancel pi_1 release_pay_1"]);
    expect(t.avisos[0]).toContain("Retención liberada TP-SOL-20261211-ABCD");
  });

  it("REQ-11318: con cobroAuto=0 no libera: solo aviso al PO para hacerlo desde el panel", async () => {
    const t = await montar();
    await responderEnlace(t.rechazar(), {}, t.deps());
    expect(t.stripe).toEqual([]);
    expect(t.avisos[0]).toContain("libera la retención desde el panel");
  });

  it("REQ-11318: fase B (hoy, por omisión): «No hay lugar» con cobroAuto=1 no libera solo y avisa al PO para liberar desde el panel", async () => {
    const t = await montar({ cobroAuto: true });
    await responderEnlace(t.rechazar(), {}, t.deps());
    expect(t.stripe).toEqual([]);
    expect(t.pago()).toBe("held");
    expect(t.avisos[0]).toContain("libera la retención desde el panel");
  });

  it("REQ-11318: con LIBERAR_AL_INSTANTE=false (fase B) no libera aunque cobroAuto=1", async () => {
    const t = await montar({ cobroAuto: true, liberarAlInstante: false });
    await responderEnlace(t.rechazar(), {}, t.deps());
    expect(t.stripe).toEqual([]);
    expect(t.pago()).toBe("held");
  });

  it("REQ-11318: 'vencida' por el barrido con cobroAuto=1 → libera al instante; con 0 solo avisa", async () => {
    const a = await montar({ cobroAuto: true, liberarAlInstante: true });
    expect(await a.barrer(48)).toMatchObject({ vencidas: 1 });
    expect(a.stripe).toEqual(["cancel pi_1 release_pay_1"]);
    expect(a.avisos.at(-1)).toContain("no confirmó a tiempo");
    expect(a.avisos.at(-1)).toContain("Se liberó la retención de MXN $45,000");
    const b = await montar();
    await b.barrer(48);
    expect(b.stripe).toEqual([]);
    expect(b.avisos.at(-1)).toContain("libera la retención desde el panel");
  });

  it("REQ-11318: un rechazo por correo NO libera: queda 'revision' con aviso al PO, el enlace sigue sirviendo y no se avisa al viajero", async () => {
    const t = await montar({ cobroAuto: true, liberarAlInstante: true });
    const r = await procesarRespuestaCorreo({ asunto: "Re: booking", texto: "Sorry, we are fully booked on that date.", inReplyTo: "<m1@resend.dev>" }, t.deps());
    expect(r).toEqual({ folio: "TP-SOL-20261211-ABCD", estado: "revision" });
    expect(t.fila().estado).toBe("revision");
    expect(t.fila().tokenHash).toBeTruthy();
    expect(JSON.parse(t.fila().detalle as string).rechazoPorCorreo).toBe(true);
    expect(t.stripe).toEqual([]);
    expect(t.avisos[0]).toContain("parece decir que no hay lugar");
    expect(t.mila.map((m) => m.estado)).toEqual(["recibida"]);
    // y si después usa el botón «No hay lugar», ahí sí se libera
    await responderEnlace(t.rechazar(), {}, t.deps());
    expect(t.stripe).toEqual(["cancel pi_1 release_pay_1"]);
  });

  // REQ-11381 reemplaza la parte «ni avisa al viajero» de este caso: ahora sí se le avisa 'vencida' (sin liberar).
  it("REQ-11318: una solicitud que nunca salió (esperaba el «sí B-…») y vence no libera; REQ-11381: el viajero recibe 'vencida'", async () => {
    const t = await montar({ cobroAuto: true, liberarAlInstante: true, modo: "aprobacion" });
    expect(t.res).toBe("borrador");
    await t.barrer(48);
    expect(t.fila().estado).toBe("vencida");
    expect(t.stripe).toEqual([]);
    expect(t.mila.map((m) => [m.estado, m.liberada])).toEqual([["vencida", false]]);
  });
});

describe("avisos al viajero por Mila y correo de respaldo (REQ-11319)", () => {
  it("REQ-11319: al enviar la solicitud, Mila recibe 'recibida' con el contrato exacto (sin campos extra)", async () => {
    const t = await montar();
    expect(t.res).toBe("enviada");
    expect(t.mila).toEqual([{ negocio: "travel-puzzle", folio: REF, estado: "recibida", telefono: "+525512345678", idioma: "es", nombre: "Ana",
      viaje: "Rajastán 8 días · Privado", slug: "rajastan-8-dias", fecha: "2027-03-10", hora: "09:00", personas: 3, destino: "Jaipur", plazoHoras: 48 }]);
    expect(t.correosCliente).toEqual([]);
  });

  it("REQ-11319: confirmada y cobrada → Mila con número, punto y cobrado:true", async () => {
    const t = await montar({ cobroAuto: true, liberarAlInstante: true });
    await responderEnlace(t.confirmar(), { ...FORM, punto: "Lobby Hotel Taj" }, t.deps());
    expect(t.mila[1]).toMatchObject({ estado: "confirmada", confirmacion: "EX-4471", cobrado: true });
    expect(t.mila[1]).not.toHaveProperty("liberada");
  });

  it("REQ-11895: «¡Confirmado!» le pide al viajero los datos del convenio con su enlace; rechazada no los pide y Mila no recibe campos extra", async () => {
    const t = await montar();
    await responderEnlace(t.confirmar(), FORM, t.deps());
    const c = t.correosCliente.find((x) => x.subject.includes("confirmada"))!;
    expect(c.text).toContain("Te falta un paso\nEl operador necesita estos datos para tu reserva: pasaportes. Mándalos cuanto antes.");
    expect(c.text).toContain(`https://travelpuzzle.com.mx/mi-cuenta/reservas/${REF}/datos?idioma=es`);
    expect(Object.keys(t.mila[1]).filter((k) => k.startsWith("datos"))).toEqual([]);
    const r = await montar({ telefono: "" });
    await responderEnlace(r.rechazar(), {}, r.deps());
    expect(r.correosCliente[0].text).not.toContain("/datos");
  });

  it.each(["en", "pt", "fr", "de", "it"])("REQ-11895: quien compró en %s abre el formulario en su idioma", async (idioma) => {
    const t = await montar({ idioma });
    await responderEnlace(t.confirmar(), FORM, t.deps());
    expect(t.correosCliente.at(-1)!.text).toContain(`https://travelpuzzle.com.mx/mi-cuenta/reservas/${REF}/datos?idioma=${idioma}`);
  });

  it("REQ-11319: rechazada → liberada:true solo si se canceló en Stripe", async () => {
    const a = await montar({ cobroAuto: true, liberarAlInstante: true });
    await responderEnlace(a.rechazar(), {}, a.deps());
    expect(a.mila[1]).toMatchObject({ estado: "rechazada", liberada: true, cobrado: false });
    const b = await montar({ cobroAuto: true, liberarAlInstante: true, stripeFalla: true });
    await responderEnlace(b.rechazar(), {}, b.deps());
    expect(b.mila[1]).toMatchObject({ estado: "rechazada", liberada: false });
  });

  // REQ-11383: al salir directo, el «recibida» va solo por Mila (el correo de la retención ya lleva el plazo).
  it("REQ-11319: Mila fuera de la ventana de 24 h → el correo equivalente al cliente (REQ-11383: salvo el 'recibida' del mismo evento)", async () => {
    const t = await montar({ mila: { enviado: false, motivo: "fuera_de_ventana" } });
    expect(t.correosCliente).toEqual([]);
    await responderEnlace(t.confirmar(), { ...FORM, precio: "si" }, t.deps());
    expect(t.correosCliente[0]).toMatchObject({ to: "ana@example.com", subject: "Travel Puzzle / Tu reserva está confirmada · SOL-20261211-ABCD" });
    expect(t.correosCliente[0].text).toContain("EX-4471");
  });

  it("REQ-11319: Mila falla → correo; vencida liberada → solo el «Liberamos tu tarjeta» de settleHold (sin duplicar)", async () => {
    const t = await montar({ mila: "falla", cobroAuto: true, liberarAlInstante: true });
    await t.barrer(48);
    expect(t.correosCliente.map((c) => c.subject)).toEqual([ // REQ-11383: sin el «Pedimos tu lugar» del mismo evento de la retención
      "Travel Puzzle / Liberamos tu tarjeta · SOL-20261211-ABCD",
    ]);
  });

  it("REQ-11319: sin teléfono válido no se llama a Mila y va el correo; un error de aviso nunca tumba la respuesta", async () => {
    const t = await montar({ telefono: "" });
    expect(t.mila).toEqual([]);
    expect(t.correosCliente).toHaveLength(0); // REQ-11383
    const p = await responderEnlace(t.rechazar(), {}, t.deps());
    expect(p.status).toBe(200);
    expect(t.correosCliente[0].subject).toBe("Travel Puzzle / No hubo lugar para tu viaje · SOL-20261211-ABCD");
  });

  it("REQ-11319: cuando sale el borrador aprobado (gate B), el barrido avisa 'recibida'", async () => {
    const t = await montar({ modo: "aprobacion" });
    expect(t.mila).toEqual([]);
    await t.barrer(2, { estado: "enviado", mensajeId: "<b1@resend.dev>", enviadoEn: "2026-12-11T14:00:00.000Z" });
    expect(t.mila.map((m) => [m.estado, m.plazoHoras])).toEqual([["recibida", 48]]); // REQ-11376: 48 h desde que salió (antes 46)
  });
});
