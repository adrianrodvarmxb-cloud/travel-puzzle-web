import { describe, expect, it, vi } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { correrRecordatorios, createSeguimientoRepo, marcarInicioLead, type DbSeguimiento } from "./seguimiento";
import { leerEtiquetaLead } from "./lib/seguimiento";

type Stmt = { all: (...v: unknown[]) => unknown[]; run: (...v: unknown[]) => { changes: number | bigint } };
type Db = { exec: (s: string) => void; prepare: (s: string) => Stmt };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };
const SQL = readFileSync("migrations/0055_contacto_seguimiento.sql", "utf8");

/** La base real de SQLite con la migración 0055 (la misma de D1), sin mocks de la lógica. */
function base() {
  const d = new DatabaseSync(":memory:");
  d.exec(SQL);
  const db: DbSeguimiento = {
    all: async <T,>(sql: string, ...p: unknown[]) => d.prepare(sql).all(...p) as T[],
    run: async (sql: string, ...p: unknown[]) => Number(d.prepare(sql).run(...p).changes),
  };
  return { d, repo: createSeguimientoRepo(db) };
}
const A = "a".repeat(32), B = "b".repeat(32), C = "c".repeat(32);
const lead = (id: string, now: string, email = `${id.slice(0, 3)}@example.com`) =>
  ({ id, email, idioma: "es" as const, tipo: "contacto" as const, tema: "viaje" as const, now: new Date(now) });
const NOW = new Date("2026-12-22T17:00:00Z"); // 11:00 en CDMX

function deps(repo: ReturnType<typeof base>["repo"], over: { enabled?: boolean; send?: ReturnType<typeof vi.fn>; now?: () => Date } = {}) {
  return { enabled: true, repo, send: vi.fn().mockResolvedValue("id"), now: () => NOW, whatsapp: "525536490320", logoUrl: "https://x/logo.png", log: vi.fn(), ...over };
}

describe("REQ-11690: tabla ContactoSeguimiento (migración 0055)", () => {
  it("REQ-11690: guarda solo correo, idioma, tipo, tema y fecha, y rechaza códigos e idiomas inválidos", async () => {
    const { d, repo } = base();
    await repo.guardar(lead(A, "2026-12-20T10:00:00Z"));
    expect(d.prepare(`SELECT * FROM "ContactoSeguimiento"`).all()).toEqual([
      { id: A, email: "aaa@example.com", idioma: "es", tipo: "contacto", tema: "viaje", createdAt: "2026-12-20T10:00:00.000Z", inicioAt: null, recordatorioAt: null, respuestasDia: null, respuestas: 0 },
    ]);
    await expect(repo.guardar({ ...lead("x".repeat(32), "2026-12-20T10:00:00Z") })).rejects.toThrow();
    await expect(repo.guardar({ ...lead(B, "2026-12-20T10:00:00Z"), idioma: "fr" as "es" })).rejects.toThrow();
  });

  it("REQ-11690: borra las filas de más de 30 días y deja las demás", async () => {
    const { d, repo } = base();
    await repo.guardar(lead(A, "2026-11-22T16:59:00Z"));
    await repo.guardar(lead(B, "2026-11-22T17:01:00Z"));
    await correrRecordatorios(deps(repo));
    expect(d.prepare(`SELECT "id" FROM "ContactoSeguimiento"`).all()).toEqual([{ id: B }]);
  });
});

describe("REQ-11691: el único recordatorio de Mila", () => {
  it("REQ-11696: (y REQ-11691) a las 48 h sale uno, desde comercial@ sin copias y con el código oculto en el botón", async () => {
    const { repo } = base();
    await repo.guardar(lead(A, "2026-12-20T17:00:00Z"));
    await repo.guardar(lead(B, "2026-12-20T18:00:00Z")); // 47 h
    const d = deps(repo);
    expect(await correrRecordatorios(d)).toEqual({ enviados: 1, fallidos: 0, borrados: 0 });
    const mail = d.send.mock.calls[0][0];
    expect(mail.to).toBe("aaa@example.com");
    expect(mail.from).toBe("Mila · Travel Puzzle <comercial@travelpuzzle.com.mx>");
    expect(mail.replyTo).toBe("comercial@travelpuzzle.com.mx");
    expect(mail.cc).toEqual([]);
    expect(mail.subject).toBe("Travel Puzzle / ¿Seguimos con tu viaje?");
    const wa = decodeURIComponent(/https:\/\/wa\.me\/525536490320\?text=(\S+)/.exec(mail.text)![1]);
    expect(leerEtiquetaLead(wa)).toBe(A);
  });

  it("REQ-11691: nunca dos: la segunda corrida no manda nada, aunque el primer envío haya fallado", async () => {
    const { repo } = base();
    await repo.guardar(lead(A, "2026-12-20T10:00:00Z"));
    const falla = deps(repo, { send: vi.fn().mockRejectedValue(new Error("Resend 500")) });
    expect(await correrRecordatorios(falla)).toEqual({ enviados: 0, fallidos: 1, borrados: 0 });
    expect(falla.log).toHaveBeenCalledWith(expect.stringContaining("recordatorio no enviado"));
    const otra = deps(repo);
    expect(await correrRecordatorios(otra)).toEqual({ enviados: 0, fallidos: 0, borrados: 0 });
    expect(otra.send).not.toHaveBeenCalled();
  });

  it("REQ-11691: quien abrió el WhatsApp no recibe recordatorio", async () => {
    const { repo } = base();
    await repo.guardar(lead(A, "2026-12-20T10:00:00Z"));
    await repo.marcarInicio(A, new Date("2026-12-20T12:00:00Z"));
    const d = deps(repo);
    await correrRecordatorios(d);
    expect(d.send).not.toHaveBeenCalled();
  });

  it("REQ-11691: apagado no toca la base ni manda nada; de noche espera", async () => {
    const { repo } = base();
    await repo.guardar(lead(A, "2026-12-20T10:00:00Z"));
    const apagado = deps(repo, { enabled: false });
    expect(await correrRecordatorios(apagado)).toEqual({ skipped: "apagado" });
    const noche = deps(repo, { now: () => new Date("2026-12-22T05:00:00Z") }); // 23:00 CDMX
    expect(await correrRecordatorios(noche)).toEqual({ enviados: 0, fallidos: 0, borrados: 0 });
    expect(apagado.send).not.toHaveBeenCalled();
    expect(noche.send).not.toHaveBeenCalled();
  });
});

describe("REQ-11692: Mila marca que la persona abrió el WhatsApp", () => {
  it("REQ-11692: con el código marca el inicio; la segunda llamada no cambia la hora", async () => {
    const { d, repo } = base();
    await repo.guardar(lead(A, "2026-12-20T10:00:00Z"));
    const r = await marcarInicioLead({ enabled: true, repo, now: () => new Date("2026-12-20T11:00:00Z") }, A.toUpperCase());
    expect(r).toEqual({ status: 200, body: { ok: true } });
    expect(await marcarInicioLead({ enabled: true, repo, now: () => new Date("2026-12-21T11:00:00Z") }, A)).toEqual({ status: 200, body: { ok: true } });
    expect(d.prepare(`SELECT "inicioAt" FROM "ContactoSeguimiento"`).all()).toEqual([{ inicioAt: "2026-12-20T11:00:00.000Z" }]);
  });

  it("REQ-11692: código inválido, desconocido, vencido o bandera apagada responden 404 sin decir por qué", async () => {
    const { repo } = base();
    await repo.guardar(lead(C, "2026-11-01T10:00:00Z"));
    const now = () => NOW;
    for (const c of ["nada", B, C, undefined]) expect(await marcarInicioLead({ enabled: true, repo, now }, c)).toEqual({ status: 404, body: { error: "not_found" } });
    await repo.guardar(lead(A, "2026-12-21T10:00:00Z"));
    expect(await marcarInicioLead({ enabled: false, repo, now }, A)).toEqual({ status: 404, body: { error: "not_found" } });
  });
});

describe("REQ-12267: el tope diario de respuestas es por correo", () => {
  it("REQ-12267: volver a mandar el formulario no reinicia el tope", async () => {
    const { repo } = base();
    await repo.guardar(lead(A, "2026-12-22T10:00:00Z", "x@example.com"));
    expect(await repo.contarRespuesta(A, "2026-12-22", 2)).toBe(true);
    expect(await repo.contarRespuesta(A, "2026-12-22", 2)).toBe(true);
    await repo.guardar(lead(B, "2026-12-22T11:00:00Z", "X@example.com"));
    expect(await repo.contarRespuesta(B, "2026-12-22", 2)).toBe(false);
    expect(await repo.contarRespuesta(B, "2026-12-23", 2)).toBe(true);
  });
});
