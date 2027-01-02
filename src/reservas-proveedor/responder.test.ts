import { describe, expect, it } from "vitest";
import type { Correo } from "@/proveedores/lib/correo";
import { dbDePrueba, sembrar } from "./prueba-db";
import { createReservasRepo } from "./repo";
import { solicitarReserva } from "./solicitar";
import { procesarRespuestaCorreo, responderEnlace, verEnlace, type DepsResponder } from "./responder";

const AHORA = new Date("2026-12-11T12:00:00.000Z");
const REF = "SOL-20261211-ABCD";
const tok = (texto: string, i: number) => [...texto.matchAll(/\/api\/reservas-proveedor\/(\S+)/g)][i][1];

/** Una solicitud enviada de verdad (solicitar.ts) y sus dos enlaces. */
async function enviada(idioma = "es") {
  const { db, sql } = dbDePrueba();
  sembrar(sql, { reservaModo: "directo", idioma });
  const repo = createReservasRepo(db);
  let correo!: Correo;
  await solicitarReserva(REF, { repo, ahora: AHORA, heldAt: AHORA, secreto: "s3creto", siteUrl: "https://travelpuzzle.com.mx", nuevoId: () => "rs_1", nonce: () => "n-1",
    enviar: async (c) => { correo = c; return "<m1@resend.dev>"; }, avisarPO: async () => {} });
  const avisos: string[] = [];
  const deps = (extra: Partial<DepsResponder> = {}): DepsResponder => ({
    repo, ahora: new Date("2026-12-12T08:00:00.000Z"), secreto: "s3creto", avisarPO: async (a, t) => { avisos.push(`${a}\n${t}`); }, ...extra,
  });
  const fila = () => sql.prepare(`SELECT * FROM "ReservaSolicitud"`).all()[0] as Record<string, unknown>;
  return { confirmar: tok(correo.text, 0), rechazar: tok(correo.text, 1), deps, avisos, fila, correo };
}

const FORM = { numero: "EX-4471", nombre: "Raj Patel", fecha: "2027-03-10", hora: "09:00", personas: "3", precio: "si" }; // REQ-11375: marca «el precio se mantiene»

describe("página del proveedor con enlace firmado (REQ-11264)", () => {
  it("REQ-11264: GET muestra el resumen y el formulario precargado sin cambiar nada (los antivirus abren enlaces)", async () => {
    const t = await enviada();
    const p = await verEnlace(t.confirmar, t.deps());
    expect(p.status).toBe(200);
    expect(p.html).toContain("TP-SOL-20261211-ABCD");
    expect(p.html).toContain('name="numero" required');
    expect(p.html).toContain('value="2027-03-10"');
    expect(p.html).toContain("2026-12-13 17:30 (Asia/Kolkata)");
    expect(t.fila().tokenHash).toBeTruthy();
    expect(t.avisos).toEqual([]);
  });

  it("REQ-11264: «Confirmo» sin número de confirmación no confirma, vuelve el formulario y el enlace sigue sirviendo", async () => {
    const t = await enviada();
    const p = await responderEnlace(t.confirmar, { ...FORM, numero: " " }, t.deps());
    expect(p.status).toBe(400);
    expect(p.html).toContain("número de confirmación");
    expect(t.fila()).toMatchObject({ estado: "enviada" });
    expect(t.fila().tokenHash).toBeTruthy();
  });

  it("REQ-11264: «Confirmo» completo y que cuadra → 'confirmada', avisa al PO, no cobra, y el enlace es de un solo uso (los dos)", async () => {
    const t = await enviada();
    const p = await responderEnlace(t.confirmar, FORM, t.deps());
    expect(p.status).toBe(200);
    expect(t.fila()).toMatchObject({ estado: "confirmada", confirmacionProveedor: "EX-4471", confirmadoPor: "Raj Patel", tokenHash: null });
    expect(t.avisos[0]).toContain("Exotic Escapes confirmó");
    expect(t.avisos[0]).toContain("EX-4471");
    expect(t.avisos[0]).toContain("No se cobró ni se liberó nada");
    expect((await responderEnlace(t.confirmar, FORM, t.deps())).status).toBe(410);
    expect((await responderEnlace(t.rechazar, {}, t.deps())).status).toBe(410);
    expect((await verEnlace(t.confirmar, t.deps())).status).toBe(410);
  });

  it("REQ-11264: «Confirmo» con otra hora o personas → 'revision' con motivos (nunca 'confirmada')", async () => {
    const t = await enviada();
    await responderEnlace(t.confirmar, { ...FORM, hora: "11:00", personas: "2" }, t.deps());
    expect(t.fila().estado).toBe("revision");
    expect(JSON.parse(t.fila().detalle as string).motivos).toEqual(["hora", "personas"]);
    expect(t.avisos[0]).toContain("la hora no coincide, las personas no coinciden");
  });

  it("REQ-11264: «No hay lugar» → 'rechazada' y avisa al PO; alResolver (PR 4) solo se llama si alguien la conecta", async () => {
    const t = await enviada("en");
    const llamadas: string[] = [];
    const p = await responderEnlace(t.rechazar, { nombre: "Raj", nota: "fully booked" }, t.deps({ alResolver: async (r, e) => { llamadas.push(`${r}:${e}`); } }));
    expect(p.html).toContain("no availability recorded");
    expect(t.fila()).toMatchObject({ estado: "rechazada", tokenHash: null });
    expect(t.avisos[0]).toContain("no tiene lugar");
    expect(llamadas).toEqual(["SOL-20261211-ABCD:rechazada"]);
  });

  it("REQ-11264: token alterado, de otro secreto o vencido no sirve", async () => {
    const t = await enviada();
    expect((await verEnlace(t.confirmar.slice(0, -2) + "xx", t.deps())).status).toBe(404);
    expect((await verEnlace(t.confirmar, t.deps({ secreto: "otro" }))).status).toBe(404);
    expect((await verEnlace("basura", t.deps())).status).toBe(404);
    const tarde = await verEnlace(t.confirmar, t.deps({ ahora: new Date("2026-12-14T00:00:00.000Z") }));
    expect(tarde.status).toBe(410);
    expect(tarde.html).toContain("venció");
  });
});

describe("respuesta por correo (REQ-11266)", () => {
  it("REQ-11266: «ok, confirmado» por correo NUNCA confirma: queda 'revision', el botón sigue sirviendo y avisa al PO", async () => {
    const t = await enviada();
    const r = await procesarRespuestaCorreo({ asunto: "Re: [TP-SOL-20261211-ABCD] Solicitud de reserva", texto: "Ok, confirmado!\n\n> Hola, equipo" }, t.deps());
    expect(r).toEqual({ folio: "TP-SOL-20261211-ABCD", estado: "revision" });
    expect(t.fila().estado).toBe("revision");
    expect(t.fila().tokenHash).toBeTruthy();
    expect(t.avisos[0]).toContain("un correo nunca confirma");
    expect(t.avisos[0]).toContain("Ok, confirmado!");
    // y luego el proveedor usa el botón
    await responderEnlace(t.confirmar, FORM, t.deps());
    expect(t.fila().estado).toBe("confirmada");
  });

  // REQ-11318 (gate D) cambió el alcance de REQ-11266: un rechazo por correo ya no cierra la solicitud (antes: 'rechazada').
  it("REQ-11318: un rechazo claro por el hilo (In-Reply-To) se reconoce, pero queda 'revision', el enlace sigue sirviendo y avisa al PO", async () => {
    const t = await enviada();
    const r = await procesarRespuestaCorreo({ asunto: "Re: booking", texto: "Sorry, we are fully booked on that date.", inReplyTo: "<m1@resend.dev>" }, t.deps());
    expect(r?.estado).toBe("revision");
    expect(t.fila()).toMatchObject({ estado: "revision" });
    expect(t.fila().tokenHash).toBeTruthy();
    expect(JSON.parse(t.fila().detalle as string).rechazoPorCorreo).toBe(true);
    expect(t.avisos[0]).toContain("parece decir que no hay lugar");
  });

  it("REQ-11266: un correo sin folio ni hilo de una solicitud abierta no toca nada", async () => {
    const t = await enviada();
    expect(await procesarRespuestaCorreo({ asunto: "Tarifas 2027", texto: "no hay lugar" }, t.deps())).toBeNull();
    expect(t.fila().estado).toBe("enviada");
    expect(t.avisos).toEqual([]);
  });
});

describe("REQ-12533: cambio de fecha avisado por correo tras confirmar", () => {
  async function confirmada() {
    const t = await enviada();
    await responderEnlace(t.confirmar, FORM, t.deps());
    t.avisos.length = 0;
    return t;
  }
  const asunto = "Re: [TP-SOL-20261211-ABCD] Solicitud de reserva";
  it("REQ-12533: un correo que habla de cambiar la fecha avisa al equipo y no mueve la reserva ni le escribe al cliente", async () => {
    const t = await confirmada();
    expect(await procesarRespuestaCorreo({ asunto, texto: "We need to reschedule the tour to March 11, sorry." }, t.deps())).toBeNull();
    expect(t.fila().estado).toBe("confirmada");
    expect(t.avisos).toHaveLength(1);
    expect(t.avisos[0]).toContain("posible cambio");
    expect(t.avisos[0]).toContain("/admin/solicitudes");
  });
  it("REQ-12533: un «gracias» tras confirmar no genera aviso", async () => {
    const t = await confirmada();
    await procesarRespuestaCorreo({ asunto, texto: "Thank you, see you soon.\n\n> please tell us if anything changes" }, t.deps());
    expect(t.avisos).toEqual([]);
  });
});
