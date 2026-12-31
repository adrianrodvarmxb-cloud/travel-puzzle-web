// Lote D del frente #1206 (REQ-11370…11385): flujo con la base SQLite real (migración 0041) y settleHold real; solo Stripe,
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
import { responderEnlace, verEnlace, type DepsResponder } from "./responder";
import { barrerSolicitudes, corteAlSalir } from "./barrido";
import { recordarViajes } from "./recordatorios-viaje";
import type { DepsAvisoCliente, DepsResolucion } from "./resolucion";

const AHORA = new Date("2026-12-11T12:00:00.000Z");
const REF = "SOL-20261211-ABCD";
const H = 3_600_000;
const FORM = { numero: "EX-4471", nombre: "Raj Patel", fecha: "2027-03-10", hora: "09:00", personas: "3", precio: "si" };
const tok = (texto: string, i: number) => [...texto.matchAll(/\/api\/reservas-proveedor\/(\S+)/g)][i][1];

async function montar(p: { cobroAuto?: boolean; modo?: "directo" | "aprobacion"; mila?: boolean } = {}) {
  const { db, sql } = dbDePrueba();
  sembrar(sql, { reservaModo: p.modo ?? "directo" });
  if (p.cobroAuto) activarCobroAuto(sql); // REQ-11664
  sql.prepare(`UPDATE "Trip" SET "includes"='["Guía en español","Hoteles 4*"]', "excludes"='["Vuelos internacionales"]', "cancellation"='{"type":"tiers","tiers":[{"daysBefore":29,"refundPct":75}]}', "visaInfo"='Visa electrónica (e-Visa) antes de salir.'`).run();
  sql.prepare(`INSERT INTO "Payment" ("id","requestId","status","amountCentavos","createdAt") VALUES ('pay_1','req-1','held',4500000,'2026-12-11T12:00:00.000Z')`).run();
  const repo = createReservasRepo(db, { candado: conConvenioDePrueba });
  const correosCliente: { to: string; subject: string; text: string; html: string }[] = [];
  const mila: unknown[] = [];
  let estadoPago: "held" | "paid" = "held";
  const held: HeldPayment = {
    payment: { id: "pay_1", paymentIntent: "pi_1", amountCentavos: 4_500_000, originalAmount: 45_000, originalCurrency: "MXN", kind: "total" },
    request: { id: "req-1", ref: REF, tripTitle: "Rajastán 8 días", email: "ana@example.com", firstName: "Ana", date: "2027-03-10", adults: 2, children: 1, infants: 0 },
  };
  const settleDeps: SettleDeps = {
    enabled: true, now: AHORA, siteUrl: "https://travelpuzzle.com.mx", logoUrl: "logo",
    findHeld: async () => (estadoPago === "held" ? held : null), capture: async () => undefined, cancel: async () => undefined,
    markCaptured: async () => { const ok = estadoPago === "held"; estadoPago = "paid"; sql.prepare(`UPDATE "TripRequest" SET "status"='paid'`).run(); return ok; },
    markReleased: async () => true, setRequestStatus: async () => undefined,
    sendCustomer: async (m) => { correosCliente.push(m); }, sendTeam: async () => undefined,
  };
  const cliente: DepsAvisoCliente = {
    cliente: (ref) => repo.cliente(ref),
    ...(p.mila ? { mila: async (c) => { mila.push(c); return { enviado: true }; } } : {}),
    correo: async (m) => { correosCliente.push(m); }, logoUrl: "logo", empresa: "CLAUDIA LETICIA RODRÍGUEZ LAVEAGA (TRAVEL PUZZLE), RNT 0410005dffc63", siteUrl: "https://travelpuzzle.com.mx",
  };
  const resolucion: DepsResolucion = { cobroAuto: (id) => repo.cobroAuto(id), settle: (i) => settleHold(i, settleDeps), cliente };
  let correo!: Correo; const avisos: string[] = [];
  const res = await solicitarReserva(REF, { repo, ahora: AHORA, heldAt: AHORA, secreto: "s3creto", siteUrl: "https://travelpuzzle.com.mx", nuevoId: () => "rs_1", nonce: () => "n-1",
    enviar: async (c) => { correo = c; return "<m1@resend.dev>"; }, dejarBorrador: async (c) => { correo = c; return { id: "b-1" }; }, avisarPO: async (a, t) => { avisos.push(`${a}\n${t}`); }, cliente });
  const deps = (): DepsResponder => ({ repo, ahora: new Date("2026-12-12T08:00:00.000Z"), secreto: "s3creto", avisarPO: async (a, t) => { avisos.push(`${a}\n${t}`); }, resolucion });
  const fila = () => sql.prepare(`SELECT * FROM "ReservaSolicitud"`).all()[0] as Record<string, unknown>;
  return { res, correo: () => correo, deps, avisos, correosCliente, mila, fila, sql, repo, resolucion, pago: () => estadoPago };
}

describe("REQ-11375: con nota o sin «el precio se mantiene», la confirmación va a revisión y no se cobra sola", () => {
  it("REQ-11375: la página del proveedor trae la casilla «el precio se mantiene»", async () => {
    const t = await montar({ cobroAuto: true });
    expect((await verEnlace(tok(t.correo().text, 0), t.deps())).html).toContain('name="precio"');
  });
  it("REQ-11375: sin la casilla → 'revision' con aviso al PO, sin cobro", async () => {
    const t = await montar({ cobroAuto: true });
    const { precio: _p, ...sinPrecio } = FORM;
    await responderEnlace(tok(t.correo().text, 0), sinPrecio, t.deps());
    expect(t.fila().estado).toBe("revision");
    expect(t.pago()).toBe("held");
    expect(t.avisos.at(-1)).toContain("no marcó que el precio se mantiene");
  });
  it("REQ-11375: con nota no vacía → 'revision', sin cobro", async () => {
    const t = await montar({ cobroAuto: true });
    await responderEnlace(tok(t.correo().text, 0), { ...FORM, nota: "El hotel cambia a otro de la misma categoría" }, t.deps());
    expect(t.fila().estado).toBe("revision");
    expect(t.pago()).toBe("held");
    expect(t.avisos.at(-1)).toContain("dejó una nota");
  });
});

describe("REQ-11371, REQ-11372: al confirmar, un solo correo con el número del operador, el comprobante y la constancia", () => {
  it("REQ-11371: con cobro (gate C) sale solo «¡Confirmado y pagado!» con número y constancia; no el «tu asesor te enviará la confirmación»", async () => {
    const t = await montar({ cobroAuto: true });
    await responderEnlace(tok(t.correo().text, 0), { ...FORM, punto: "Lobby Hotel Taj" }, t.deps());
    expect(t.pago()).toBe("paid");
    expect(t.correosCliente.map((c) => c.subject)).toEqual(["Travel Puzzle / Tu reserva está confirmada y pagada · SOL-20261211-ABCD"]);
    const m = t.correosCliente[0];
    expect(m.html).toContain("¡Confirmado y pagado!");
    expect(m.text).toContain("EX-4471");
    expect(m.text).toContain("Ya se hizo el cargo de MXN $45,000");
    expect(m.text).toContain("Constancia de contratación");
    expect(m.text).not.toContain("tu asesor te enviará la confirmación");
  });
  it("REQ-11371: con cobroAuto 0 → «¡Confirmado!» y hasta cuándo se cobra (día 7 de la retención)", async () => {
    const t = await montar();
    await responderEnlace(tok(t.correo().text, 0), FORM, t.deps());
    expect(t.correosCliente).toHaveLength(1);
    expect(t.correosCliente[0].subject).toBe("Travel Puzzle / Tu reserva está confirmada · SOL-20261211-ABCD");
    expect(t.correosCliente[0].text).toContain("El cargo de MXN $45,000 que está retenido en tu tarjeta se hace a más tardar el viernes, 18 de diciembre");
    expect(t.correosCliente[0].text).not.toContain("Constancia de contratación");
  });
  it("REQ-11372: el comprobante trae número, quién opera, fecha, hora, punto con mapa, viajeros, incluye/no incluye, política y pie legal", async () => {
    const t = await montar();
    await responderEnlace(tok(t.correo().text, 0), { ...FORM, punto: "Lobby Hotel Taj" }, t.deps());
    const x = t.correosCliente[0].text;
    for (const s of ["Tu comprobante", "Confirmación del operador: EX-4471", "Servicio operado en destino por: Exotic Escapes" /* REQ-11133 */, "Fecha: 2027-03-10", "Hora (local): 09:00",
      "Punto de encuentro: Lobby Hotel Taj (https://www.google.com/maps/search/?api=1&query=Lobby%20Hotel%20Taj)", "Viajeros: Ana Pérez · 2 adultos, 1 menor",
      "Incluye: Guía en español; Hoteles 4*", "No incluye: Vuelos internacionales", "29 días antes o más: 75 % de reembolso.",
      "/contrato-de-adhesion", "/terminos", "/privacidad", "RNT 0410005dffc63"]) expect(x, s).toContain(s);
    expect(t.correosCliente[0].html).toContain("data-voucher");
  });
  it("REQ-11372: aunque Mila lo mande por WhatsApp, el comprobante sale por correo", async () => {
    const t = await montar({ mila: true });
    await responderEnlace(tok(t.correo().text, 0), FORM, t.deps());
    expect(t.correosCliente.map((c) => c.subject)).toEqual(["Travel Puzzle / Tu reserva está confirmada · SOL-20261211-ABCD"]);
  });
});

describe("REQ-11376: con el gate B el plazo corre desde que la solicitud sale", () => {
  it("REQ-11376: al salir el borrador 20 h después, el corte se recalcula (48 h desde el envío, no desde la retención)", async () => {
    const t = await montar({ modo: "aprobacion" });
    expect(t.res).toBe("borrador");
    expect(t.fila().corteAt).toBe("2026-12-13T12:00:00.000Z");
    await barrerSolicitudes({ repo: t.repo, ahora: new Date(AHORA.getTime() + 20 * H), enviar: async () => "x",
      borrador: async () => ({ estado: "enviado", mensajeId: "<b@x>", enviadoEn: "2026-12-12T08:00:00.000Z" }), avisarPO: async () => {}, resolucion: t.resolucion });
    expect(t.fila().estado).toBe("enviada");
    expect(t.fila().corteAt).toBe("2026-12-14T08:00:00.000Z");
    // el enlace sigue sirviendo después del corte viejo (vale hasta el límite exterior)
    const p = await responderEnlace(tok(t.correo().text, 0), FORM, { ...t.deps(), ahora: new Date("2026-12-13T20:00:00.000Z") });
    expect(p.status).toBe(200);
    expect(t.fila().estado).toBe("confirmada");
  });
  it("REQ-11376: nunca después de la retención − 24 h", () => {
    const corte = corteAlSalir({ createdAt: "2026-12-11T12:00:00.000Z", detalle: { plazoHoras: 48, fecha: "2027-03-10", hora: "09:00" } as never }, "2026-12-16T12:00:00.000Z");
    expect(corte).toBe("2026-12-17T12:00:00.000Z");
  });
});

describe("REQ-11379, REQ-11381, REQ-11380", () => {
  it("REQ-11379: viaje de una agencia sin proveedor ligado → no sale y avisa al PO", async () => {
    const { db, sql } = dbDePrueba();
    sembrar(sql, { reservaModo: "directo" });
    sql.prepare(`UPDATE "Trip" SET "agencyId"='ag-nueva'`).run();
    sql.prepare(`INSERT INTO "Agency" ("id","name") VALUES ('ag-nueva','Operador Nuevo')`).run();
    const avisos: string[] = [];
    const r = await solicitarReserva(REF, { repo: createReservasRepo(db, { candado: conConvenioDePrueba }), ahora: AHORA, secreto: "s", siteUrl: "https://x", nuevoId: () => "1", nonce: () => "n",
      enviar: async () => "m", avisarPO: async (a, t) => { avisos.push(`${a}\n${t}`); } });
    expect(r).toBe("sin_proveedor");
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toContain("No salió la solicitud de reserva TP-SOL-20261211-ABCD a Operador Nuevo");
    expect(avisos[0]).toContain("no está ligada a ningún proveedor");
    // viaje propio (sin agencia): sin aviso extra (basta REQ-11252)
    sql.prepare(`UPDATE "Trip" SET "agencyId"=NULL`).run();
    expect(await solicitarReserva(REF, { repo: createReservasRepo(db, { candado: conConvenioDePrueba }), ahora: AHORA, secreto: "s", siteUrl: "https://x", nuevoId: () => "1", nonce: () => "n",
      enviar: async () => "m", avisarPO: async (a, t) => { avisos.push(`${a}\n${t}`); } })).toBe("sin_proveedor");
    expect(avisos).toHaveLength(1);
  });
  it("REQ-11381, REQ-11380: vence sin el «sí B-…» → el viajero recibe 'vencida' con «Tu tarjeta sigue retenida sin cargo; la liberamos a más tardar el …»", async () => {
    const t = await montar({ modo: "aprobacion" });
    await barrerSolicitudes({ repo: t.repo, ahora: new Date(AHORA.getTime() + 48 * H), enviar: async () => "x", borrador: async () => ({ estado: "programado", mensajeId: null, enviadoEn: null }),
      avisarPO: async () => {}, resolucion: t.resolucion });
    expect(t.fila().estado).toBe("vencida");
    expect(t.correosCliente).toHaveLength(1);
    expect(t.correosCliente[0].text).toContain("Tu tarjeta sigue retenida sin cargo; la liberamos a más tardar el viernes, 18 de diciembre.");
  });
  it("REQ-11380: «No hay lugar» con la tarjeta aún retenida (fase B) → sigue retenida y la fecha", async () => {
    const t = await montar();
    await responderEnlace(tok(t.correo().text, 1), {}, t.deps());
    expect(t.correosCliente[0].subject).toBe("Travel Puzzle / No hubo lugar para tu viaje · SOL-20261211-ABCD");
    expect(t.correosCliente[0].text).toContain("la liberamos a más tardar el viernes, 18 de diciembre");
  });
});

describe("REQ-11385: recordatorios antes del viaje (30, 7 y 2 días)", () => {
  it("REQ-11385: confirmada y pagada → a 30 días el recordatorio con pasaporte y visa; una sola vez", async () => {
    const t = await montar({ cobroAuto: true });
    await responderEnlace(tok(t.correo().text, 0), FORM, t.deps());
    t.sql.prepare(`INSERT INTO "Proveedor" ("id","nombre") VALUES ('jordan-experience','Jordan Experience')`).run();
    t.sql.prepare(`UPDATE "ReservaSolicitud" SET "proveedorId"='jordan-experience'`).run();
    const enviados: { subject: string; text: string }[] = [];
    const run = (fecha: string) => recordarViajes({ repo: t.repo, ahora: new Date(fecha), correo: async (m) => { enviados.push(m); }, logoUrl: "logo" });
    expect(await run("2027-01-15T12:00:00.000Z")).toEqual({ enviados: 0, errores: 0 }); // a 54 días, nada
    expect(await run("2027-02-10T12:00:00.000Z")).toEqual({ enviados: 1, errores: 0 }); // a 28 días: el de 30
    expect(await run("2027-02-10T13:00:00.000Z")).toEqual({ enviados: 0, errores: 0 }); // el cron repetido no duplica
    expect(enviados[0].subject, "REQ-11869").toBe("Travel Puzzle / Tu viaje es en 28 días · Rajastán 8 días · Privado · SOL-20261211-ABCD");
    for (const s of ["Pasaporte:", "Visa y requisitos: Visa electrónica (e-Visa) antes de salir.", "Vuelos:", "Confirmación del operador: EX-4471", "El día del tour (si no encuentras el punto de encuentro o vas tarde)" /* REQ-11191 */, "+962 798 985 070"])
      expect(enviados[0].text, s).toContain(s);
    expect(await run("2027-03-05T12:00:00.000Z")).toEqual({ enviados: 1, errores: 0 }); // a 5 días: el de 7
    expect(await run("2027-03-08T12:00:00.000Z")).toEqual({ enviados: 1, errores: 0 }); // a 2 días
    expect(await run("2027-03-09T12:00:00.000Z")).toEqual({ enviados: 0, errores: 0 });
  });
  it("REQ-11385: confirmada pero sin pagar (cobroAuto 0) → sin recordatorio", async () => {
    const t = await montar();
    await responderEnlace(tok(t.correo().text, 0), FORM, t.deps());
    const enviados: unknown[] = [];
    expect(await recordarViajes({ repo: t.repo, ahora: new Date("2027-02-10T12:00:00.000Z"), correo: async (m) => { enviados.push(m); }, logoUrl: "logo" })).toEqual({ enviados: 0, errores: 0 });
  });
});

describe("REQ-11665, REQ-11666: antes del viaje con el operador (Fantástica China)", () => {
  async function fc() {
    const t = await montar({ cobroAuto: true });
    await responderEnlace(tok(t.correo().text, 0), FORM, t.deps());
    t.sql.prepare(`INSERT INTO "Proveedor" ("id","nombre") VALUES ('fantastica-china','Fantástica China')`).run();
    t.sql.prepare(`UPDATE "ReservaSolicitud" SET "proveedorId"='fantastica-china'`).run();
    const po: string[] = []; const bandeja: { to: string[]; text: string }[] = [];
    const run = (fecha: string, conBandeja = true) => recordarViajes({ repo: t.repo, ahora: new Date(fecha), correo: async () => {}, logoUrl: "logo",
      operador: { avisarPO: async (a, x) => { po.push(`${a}\n${x}`); }, ...(conBandeja && { dejarBorrador: async (c) => { bandeja.push(c); return { id: "b1" }; } }) } });
    return { t, po, bandeja, run };
  }

  it("REQ-11665: a 45 días de la llegada le recuerda al PO el pago (una sola vez) y nunca paga", async () => {
    const f = await fc(); // llegada 2027-03-10
    await f.run("2027-01-15T12:00:00.000Z"); // 54 días: nada
    expect(f.po).toEqual([]);
    await f.run("2027-01-25T12:00:00.000Z"); // 43 días
    await f.run("2027-01-25T13:00:00.000Z"); // el cron repetido no duplica
    expect(f.po).toHaveLength(1);
    expect(f.po[0]).toMatch(/toca pagarle a /);
    expect(f.po[0]).toMatch(/factura/);
    expect(f.bandeja).toEqual([]);
  });

  it("REQ-11666: a 10 días deja en la bandeja el correo que pide el guía y avisa al PO; sin bandeja, el texto va al PO", async () => {
    const f = await fc();
    await f.run("2027-03-01T12:00:00.000Z"); // 9 días: pago y guía
    expect(f.bandeja).toHaveLength(1);
    expect(f.bandeja[0].text).toMatch(/teléfono del guía/);
    expect(f.po.some((x) => /pedir el guía/.test(x))).toBe(true);
    await f.run("2027-03-02T12:00:00.000Z");
    expect(f.bandeja).toHaveLength(1);
    const g = await fc();
    await g.run("2027-03-01T12:00:00.000Z", false);
    expect(g.po.some((x) => /No hay bandeja/.test(x))).toBe(true);
  });

  it("REQ-11665: sin el bloque operador (como antes) no hace ninguna tarea", async () => {
    const f = await fc();
    expect(await recordarViajes({ repo: f.t.repo, ahora: new Date("2027-03-01T12:00:00.000Z"), correo: async () => {}, logoUrl: "logo" })).toEqual({ enviados: 1, errores: 0 });
    expect(f.po).toEqual([]);
  });
});

describe("REQ-11917: pago a proveedores que aún no firman", () => {
  async function jordan(pagoProveedor: boolean) {
    const t = await montar({ cobroAuto: true });
    await responderEnlace(tok(t.correo().text, 0), FORM, t.deps());
    t.sql.prepare(`INSERT INTO "Proveedor" ("id","nombre") VALUES ('jordan-experience','Jordan')`).run();
    t.sql.prepare(`UPDATE "ReservaSolicitud" SET "proveedorId"='jordan-experience'`).run();
    const po: string[] = [];
    const run = (fecha: string) => recordarViajes({ repo: t.repo, ahora: new Date(fecha), correo: async () => {}, logoUrl: "logo",
      operador: { pagoProveedor, avisarPO: async (a, x) => { po.push(`${a}\n${x}`); } } });
    return { po, run };
  }

  it("REQ-11917: con la bandera avisa al confirmar y una semana antes de su plazo, sin repetir y sin pagar sin firma", async () => {
    const f = await jordan(true); // llegada 2027-03-10
    await f.run("2027-01-01T12:00:00.000Z");
    await f.run("2027-01-01T13:00:00.000Z");
    expect(f.po).toHaveLength(1);
    expect(f.po[0]).toMatch(/Ya confirmó/);
    expect(f.po[0]).toMatch(/No pagues hasta tener la firma/);
    await f.run("2027-02-28T12:00:00.000Z");
    expect(f.po).toHaveLength(2);
    expect(f.po[1]).toMatch(/Faltan 14 días/);
  });

  it("REQ-11917: con PAGO_PROVEEDOR_ON apagada no avisa nada", async () => {
    const f = await jordan(false);
    await f.run("2027-03-01T12:00:00.000Z");
    expect(f.po).toEqual([]);
  });
});

describe("REQ-11383: al retener, un solo correo al viajero", () => {
  it("REQ-11383: la solicitud que sale directo no manda además «Pedimos tu lugar» por correo (el de la retención ya lleva el plazo)", async () => {
    const t = await montar();
    expect(t.res).toBe("enviada");
    expect(t.correosCliente).toEqual([]);
  });
});
