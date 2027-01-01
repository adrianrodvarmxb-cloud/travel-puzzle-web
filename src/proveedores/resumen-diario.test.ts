// REQ-10670 / REQ-10677: el resumen diario sale por WhatsApp a cada número (Adri y Claudia) con datos reales de D1.
// npx vitest run src/proveedores/resumen-diario.test.ts
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { consultasDeD1, datosResumenDiario, mandarResumenDiario, type DepsResumenDiario } from "./resumen-diario";
import type { Borrador } from "./lib/borradores";
import type { ProveedorFila } from "./repository";

type Sql = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => unknown[] } };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Sql };

const HOY = "2026-12-17T14:05:00.000Z";
const prov = (id: string, nombre: string, extra: Partial<ProveedorFila> = {}) => ({ id, nombre, correosInvalidos: [], etapa: "contactado", ultimoNuestro: null, ultimoSuyo: null, ...extra }) as unknown as ProveedorFila;
const borr = (id: string, proveedorId: string, estado: Borrador["estado"], asunto: string, updatedAt = HOY) => ({ id, proveedorId, estado, asunto, updatedAt }) as Borrador;

function deps(p: Partial<DepsResumenDiario> = {}): DepsResumenDiario {
  return {
    repo: {
      todos: async () => [prov("p1", "Tangol"), prov("p2", "Exotic Escapes", { correosInvalidos: ["x@exotic.in"] })],
      mensajesDesde: async () => [
        { proveedor: "Tangol", direccion: "entrada", tipo: "respuesta", resumen: "Confirma tarifas 2027", fecha: HOY },
        { proveedor: "Boletín", direccion: "entrada", tipo: "otro", resumen: "Newsletter: unsubscribe here", fecha: HOY },
        { proveedor: "Tangol", direccion: "salida", tipo: "seguimiento", resumen: "nuestro", fecha: HOY },
      ],
    },
    borradores: { porEstado: async (e) => (e.includes("programado") ? [borr("aaaaaa-111", "p1", "programado", "Firma del anexo")] : [borr("bbbbbb-222", "p2", "error", "v5.2")]) },
    consultas: { ventas: async () => ({ pagados: 1, mxn: 308, retenidos: 0, cancelados: 0 }), reservas: async () => ({ nuevas: 1, confirmadas: 0 }) },
    avisar: async () => {},
    destinos: ["5215550000001", "5215536490320"],
    hoy: HOY,
    ...p,
  };
}

describe("REQ-10677: datos del resumen diario", () => {
  it("REQ-10677: junta proveedores que escribieron (sin boletines), decisiones «sí B-…», incidencias y ventas", async () => {
    const d = await datosResumenDiario(deps());
    expect(d.respondieron).toEqual([{ proveedor: "Tangol", resumen: "Confirma tarifas 2027" }]);
    expect(d.decisiones).toEqual([{ codigo: "B-AAAAAA", proveedor: "Tangol", asunto: "Firma del anexo" }]);
    expect(d.incidencias).toEqual([{ area: "proveedores", texto: "No salió el correo a Exotic Escapes (error): v5.2" }]);
    expect(d.ventas.mxn).toBe(308);
  });
});

describe("REQ-12201: el resumen dice lo que de verdad llegó y respeta lo ya decidido", () => {
  const con = (mensajes: object[], filas: ProveedorFila[] = []) => deps({ repo: { todos: async () => filas, mensajesDesde: async () => mensajes as never } });
  const entrada = (proveedor: string, resumen: string, tipo = "respuesta") => ({ proveedor, direccion: "entrada", tipo, resumen, fecha: HOY });
  it("REQ-12201: una respuesta leída de Gmail sale en el resumen, sin la marca; un boletín clasificado no", async () => {
    const d = await datosResumenDiario(con([entrada("Hotelbeds", "[gmail] Dear Mila,\n\nYour certification is approved."), entrada("Holafly", "[gmail] IMPACT, la plataforma de pagos", "boletin")]));
    expect(d.respondieron).toEqual([{ proveedor: "Hotelbeds", resumen: "Your certification is approved." }]);
  });
  it("REQ-12201: dice lo que el proveedor pide, no su presentación", async () => {
    const d = await datosResumenDiario(con([entrada("Asian Spirit", "Hola Mila, buenos dias\n\nEspero estes bien!\n\nAngela es nuestra representante comercial.\n\nMe gustaría coordinar una videollamada la primera semana de Enero.")]));
    expect(d.respondieron[0].resumen).toBe("Me gustaría coordinar una videollamada la primera semana de Enero.");
  });
  it("REQ-12201: con fecha de seguimiento decidida, no se lista antes de ese día", async () => {
    const viejo = { ultimoNuestro: "2026-11-16T11:00:00.000Z" };
    const d = await datosResumenDiario(con([], [prov("p1", "Multitravel", { ...viejo, recordarEl: "2027-01-12" }), prov("p2", "Mondial Trails", { ...viejo, recordarEl: "2026-12-17" })]));
    expect(d.hoy).toEqual([{ area: "proveedores", texto: "Recordatorio a Mondial Trails" }]);
  });
});

describe("REQ-10670: envío por WhatsApp a cada número", () => {
  it("REQ-10670: manda el mismo texto a Adri y a Claudia, con la decisión contestable por WhatsApp", async () => {
    const enviados: [string, string][] = [];
    const r = await mandarResumenDiario(deps({ avisar: async (n, t) => { enviados.push([n, t]); } }));
    expect(r).toEqual({ enviados: 2, errores: [] });
    expect(enviados.map((e) => e[0])).toEqual(["5215550000001", "5215536490320"]);
    expect(enviados[0][1]).toContain("«sí B-AAAAAA»");
    expect(enviados[0][1]).toContain("Amatista · No salió el correo"); // responsable del área
    expect(enviados[0][1]).toBe(enviados[1][1]);
  });
  it("REQ-10670: con las fechas como Date (adaptador D1 de Prisma, 19-12 «a2.slice is not a function») el resumen sale igual", async () => {
    const enviados: string[] = [];
    const conDate = deps({
      repo: { mensajesDesde: async () => [], todos: async () => [prov("p1", "Tangol", { ultimoNuestro: new Date("2026-12-08T15:00:00Z") as never }), prov("p2", "Exotic Escapes")] },
      borradores: { porEstado: async (e) => (e.includes("programado") ? [] : [borr("bbbbbb-222", "p2", "error", "v5.2", new Date(HOY) as never)]) },
      avisar: async (_n, t) => { enviados.push(t); },
    });
    const r = await mandarResumenDiario(conDate);
    expect(r).toEqual({ enviados: 2, errores: [] });
    expect(enviados[0]).toContain("Recordatorio a Tangol");
    expect(enviados[0]).toContain("No salió el correo a Exotic Escapes (error): v5.2");
  });
  it("REQ-10670: si un número falla, los demás reciben el resumen y el error se reporta", async () => {
    const r = await mandarResumenDiario(deps({ avisar: async (n) => { if (n === "5215550000001") throw new Error("avisos 500"); } }));
    expect(r.enviados).toBe(1);
    expect(r.errores).toEqual(["5215550000001: avisos 500"]);
  });
});

describe("REQ-10677: además de WhatsApp, el resumen llega por correo («A tu correo»)", () => {
  it("REQ-10677: un solo correo con el mismo contenido, sin asteriscos", async () => {
    const correos: [string, string][] = [];
    const r = await mandarResumenDiario(deps({ correo: async (a, t) => { correos.push([a, t]); } }));
    expect(correos).toHaveLength(1);
    expect(correos[0][0]).toMatch(/^Resumen diario de Mila/);
    expect(correos[0][1]).toContain("Ventas y reservas");
    expect(correos[0][1]).not.toContain("*");
    expect(r.errores).toEqual([]);
  });
  it("REQ-10677: si el correo falla, WhatsApp sale igual y el error se reporta; si WhatsApp falla, el correo cuenta como envío", async () => {
    const a = await mandarResumenDiario(deps({ correo: async () => { throw new Error("resend 500"); } }));
    expect(a.enviados).toBeGreaterThan(0);
    expect(a.errores).toEqual(["correo: resend 500"]);
    const b = await mandarResumenDiario(deps({ avisar: async () => { throw new Error("avisos 502"); }, correo: async () => {} }));
    expect(b.enviados).toBe(1);
  });
});

describe("REQ-10677: consultas de ventas y reservas en D1", () => {
  it("REQ-10677: cuenta en las últimas 24 h aunque las fechas vengan en formatos distintos (Z, +00:00, con espacio)", async () => {
    const s = new DatabaseSync(":memory:");
    s.exec(`CREATE TABLE "Payment"("status" TEXT,"amountCentavos" INT,"paidAt" TEXT,"updatedAt" TEXT);
      INSERT INTO "Payment" VALUES ('paid',30800,'2026-12-17T10:00:00.000+00:00','2026-12-17T10:00:00Z'),('paid',5000,'2026-12-10T10:00:00Z','2026-12-10T10:00:00Z'),('held',100,NULL,'2026-12-17 09:00:00'),('refunded',100,NULL,'2026-12-17 09:00:00');
      CREATE TABLE "TripRequest"("createdAt" TEXT); INSERT INTO "TripRequest" VALUES ('2026-12-17T01:00:00.000+00:00'),('2026-12-01T01:00:00Z');
      CREATE TABLE "OctoBooking"("status" TEXT,"updatedAt" TEXT); INSERT INTO "OctoBooking" VALUES ('CONFIRMED','2026-12-17 12:00:00'),('CANCELLED','2026-12-17 12:00:00');`);
    const db = { all: async <T,>(q: string, ...v: unknown[]) => s.prepare(q).all(...v) as T[], run: async () => {} };
    const c = consultasDeD1(db);
    const desde = "2026-12-16T14:05:00.000Z";
    expect(await c.ventas(desde, HOY)).toEqual({ pagados: 1, mxn: 308, retenidos: 1, cancelados: 1 });
    expect(await c.reservas(desde, HOY)).toEqual({ nuevas: 1, confirmadas: 1 });
  });
});

describe("REQ-11795: el resumen diario dice solo lo que es cierto y sin repetir", () => {
  it("REQ-11795: un correo nuestro ya salido no vuelve a salir como recordatorio pendiente", async () => {
    const d = await datosResumenDiario(deps({ repo: {
      todos: async () => [prov("p1", "Mondial", { ultimoNuestro: "2026-11-06T00:00:00Z" })],
      mensajesDesde: async () => [{ proveedor: "Mondial", direccion: "salida", tipo: "recordatorio", resumen: "", fecha: "2026-12-16T00:00:00Z" }],
    } }));
    expect(d.hoy).toEqual([]);
  });
  it("REQ-11795: sin saludos, sin números de sección, fuera de oficina en claro y sin rebotes repetidos", async () => {
    const enviados: string[] = [];
    await mandarResumenDiario(deps({ avisar: async (_n, t) => { enviados.push(t); }, repo: {
      todos: async () => [prov("p2", "Exotic", { correosInvalidos: ["x@exotic.in"] })],
      mensajesDesde: async () => [
        { proveedor: "FC", direccion: "entrada", tipo: "respuesta", resumen: "Estimada Mila, Buenos dias! Ya firmamos el contrato.", fecha: HOY },
        { proveedor: "Hotelbeds", direccion: "entrada", tipo: "respuesta", resumen: "Good day, Thank you. I will be out of the office until January 4th 2027.", fecha: HOY },
      ],
    } }));
    expect(enviados[0]).toContain("• FC: Ya firmamos el contrato.");
    expect(enviados[0]).toContain("• Hotelbeds: respuesta automática, está fuera de la oficina");
    expect(enviados[0]).not.toMatch(/\*\d\. /);
    expect(enviados[0]).not.toContain("Rebota");
  });
});
