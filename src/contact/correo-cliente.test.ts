import { describe, expect, it, vi } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { atenderCorreoCliente, type CorreoClienteDeps, type CorreoEntrante } from "./correo-cliente";
import { createSeguimientoRepo, type DbSeguimiento } from "./seguimiento";

type Stmt = { all: (...v: unknown[]) => unknown[]; run: (...v: unknown[]) => { changes: number | bigint } };
type Db = { exec: (s: string) => void; prepare: (s: string) => Stmt };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };
const SQL = readFileSync("migrations/0055_contacto_seguimiento.sql", "utf8");
const A = "a".repeat(32);
const NOW = new Date("2026-12-21T17:00:00Z");

function base() {
  const d = new DatabaseSync(":memory:");
  d.exec(SQL);
  const db: DbSeguimiento = { all: async <T,>(sql: string, ...p: unknown[]) => d.prepare(sql).all(...p) as T[], run: async (sql: string, ...p: unknown[]) => Number(d.prepare(sql).run(...p).changes) };
  return { d, repo: createSeguimientoRepo(db) };
}
const correo = (over: Partial<CorreoEntrante> = {}): CorreoEntrante => ({
  de: "Ana@Example.com", asunto: "Re: Travel Puzzle / Recibimos tu mensaje", texto: "¿Tienen tours en Oaxaca?\n\nEl sáb, Mila escribió:\n> Recibimos tu mensaje",
  messageId: "<r1@example.com>", referencias: ["<acuse@travelpuzzle.com.mx>"], tipo: "persona", autenticacionFallida: false, ...over,
});
async function deps(over: { enabled?: boolean; respuesta?: string; falla?: boolean } = {}) {
  const { d, repo } = base();
  await repo.guardar({ id: A, email: "ana@example.com", idioma: "es", tipo: "contacto", tema: "viaje", now: new Date("2026-12-20T10:00:00Z") });
  const dd = {
    enabled: over.enabled ?? true, repo,
    pedirAMila: vi.fn(async () => { if (over.falla) throw new Error("Mila 503"); return { respuesta: over.respuesta ?? "Sí, tenemos tours en Oaxaca. ¿Qué fechas tienes en mente?" }; }),
    send: vi.fn().mockResolvedValue("id"), avisar: vi.fn().mockResolvedValue(undefined), now: () => NOW,
    whatsapp: "525536490320", logoUrl: "https://x/l.png", log: vi.fn(),
  } satisfies CorreoClienteDeps;
  return { d, dd };
}

describe("REQ-11697: Mila contesta sola el correo del cliente del formulario", () => {
  it("REQ-11697: contesta en el hilo desde comercial@, sin copias, y marca que ya inició (no sale el recordatorio)", async () => {
    const { d, dd } = await deps();
    expect(await atenderCorreoCliente(correo(), dd)).toEqual({ estado: "respondido", id: A });
    expect(dd.pedirAMila).toHaveBeenCalledWith({ correo: "ana@example.com", asunto: "Re: Travel Puzzle / Recibimos tu mensaje", texto: "¿Tienen tours en Oaxaca?", messageId: "<r1@example.com>" });
    const mail = dd.send.mock.calls[0][0];
    expect(mail).toMatchObject({ to: "ana@example.com", from: "Mila · Travel Puzzle <comercial@travelpuzzle.com.mx>", replyTo: "comercial@travelpuzzle.com.mx", cc: [], subject: "Re: Travel Puzzle / Recibimos tu mensaje" });
    expect(mail.headers).toEqual({ "In-Reply-To": "<r1@example.com>", References: "<acuse@travelpuzzle.com.mx> <r1@example.com>" });
    expect(mail.text).toContain("Sí, tenemos tours en Oaxaca.");
    expect((d.prepare(`SELECT "inicioAt" FROM "ContactoSeguimiento"`).all()[0] as { inicioAt: string }).inicioAt).toBe(NOW.toISOString());
    expect(dd.avisar).not.toHaveBeenCalled();
  });

  it("REQ-11697: quien no es cliente del formulario sigue a proveedores; apagado no toca nada", async () => {
    const { dd } = await deps();
    expect(await atenderCorreoCliente(correo({ de: "ventas@proveedor.com" }), dd)).toEqual({ estado: "no_es_lead" });
    const off = (await deps({ enabled: false })).dd;
    expect(await atenderCorreoCliente(correo(), off)).toEqual({ estado: "apagado" });
    expect(off.pedirAMila).not.toHaveBeenCalled();
  });

  it("REQ-11697: correos automáticos, rebotes o con SPF/DKIM fallido no se contestan", async () => {
    for (const over of [{ tipo: "automatica" as const }, { tipo: "rebote" as const }, { autenticacionFallida: true }]) {
      const { dd } = await deps();
      expect(await atenderCorreoCliente(correo(over), dd)).toEqual({ estado: "ignorado" });
      expect(dd.pedirAMila).not.toHaveBeenCalled();
      expect(dd.send).not.toHaveBeenCalled();
    }
  });

  it("REQ-11697: a partir del sexto correo del día no contesta y avisa a Adri y Claudia; al día siguiente vuelve a contestar", async () => {
    const { dd } = await deps();
    for (let i = 0; i < 5; i++) expect((await atenderCorreoCliente(correo({ messageId: `<r${i}@x>` }), dd)).estado).toBe("respondido");
    expect(await atenderCorreoCliente(correo({ messageId: "<r6@x>" }), dd)).toEqual({ estado: "tope" });
    expect(dd.avisar).toHaveBeenCalledWith(expect.stringContaining("más de 5 correos"), expect.stringContaining("ana@example.com"));
    expect(dd.send).toHaveBeenCalledTimes(5);
    const manana = { ...dd, now: () => new Date("2026-12-22T17:00:00Z") };
    expect((await atenderCorreoCliente(correo({ messageId: "<r7@x>" }), manana)).estado).toBe("respondido");
  });

  it("REQ-11697: si Mila falla no sale nada y avisa con el correo del cliente", async () => {
    const { dd } = await deps({ falla: true });
    expect(await atenderCorreoCliente(correo(), dd)).toEqual({ estado: "fallo_mila" });
    expect(dd.send).not.toHaveBeenCalled();
    expect(dd.avisar).toHaveBeenCalledWith(expect.stringContaining("Mila no pudo contestar"), expect.stringContaining("¿Tienen tours en Oaxaca?"));
  });

  it("REQ-11697: un correo que solo trae lo citado, o que Mila ya contestó (duplicado), no se contesta", async () => {
    const { dd } = await deps();
    expect(await atenderCorreoCliente(correo({ texto: "> Recibimos tu mensaje" }), dd)).toEqual({ estado: "vacio" });
    const dup = (await deps({ respuesta: "" })).dd;
    expect(await atenderCorreoCliente(correo(), dup)).toEqual({ estado: "sin_respuesta" });
    expect(dup.send).not.toHaveBeenCalled();
  });
});
