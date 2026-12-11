// REQ-11295: lectura de Gmail (I/O) con fetch falso y repositorio en memoria: sin Google, D1 ni cPanel reales.
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { leerGmail, type GmailLecturaRepo } from "./gmail";
import { createGmailLecturaRepo, type Db, type ProveedorFila, type ProveedoresRepo } from "./repository";
import { b64url, hilo, mensaje, PROVEEDOR_CORREO } from "./lib/gmail-fixtures";
import type { GmailHiloApi } from "./lib/gmail";

const HOY = "2026-12-11T18:00:00.000Z";
const T = Date.parse("2026-12-10T15:00:00.000Z");
const CRED = { client_id: "id-de-prueba", client_secret: "secreto-de-prueba", refresh_token: "refresh-de-prueba" };

const base = (x: Partial<ProveedorFila>): ProveedorFila => ({
  id: "ejemplo", nombre: "Ejemplo DMC", tipo: "dmc", publicado: false, bloqueado: false, agencyId: null, canal: "correo", idioma: "es", contacto: "",
  correos: [PROVEEDOR_CORREO], dominios: ["ejemplo-dmc.test"], destinos: "", integracion: "desconocida", cobro: "desconocido", tiempoRespuesta: "", correosInvalidos: [],
  zonaHoraria: "America/Mexico_City", checklist: [], bloqueos: {}, ultimoAsunto: null, hiloId: null, notas: "", etapa: "contactado", recordatorios: 0, ...x,
});

function memoria(lista: ProveedorFila[], previos: string[] = []) {
  const mensajes: { id: string; proveedorId: string; direccion: string; tipo: string; resumen: string; fecha: string }[] = previos.map((id) => ({ id, proveedorId: "ejemplo", direccion: "entrada", tipo: "respuesta", resumen: "", fecha: "2026-12-01T00:00:00.000Z" }));
  const documentos: { id: string; mensajeId: string }[] = [];
  const repo: ProveedoresRepo = {
    todos: async () => lista.map((p) => ({ ...p })),
    guardarEstado: async (id, s) => { Object.assign(lista.find((x) => x.id === id)!, s); },
    registrarMensaje: async (m) => { mensajes.push(m); },
    yaRegistrado: async (id) => mensajes.some((m) => m.id === id),
    registrarDocumento: async (d) => { documentos.push(d); },
    mensajesDesde: async () => [], documentosDesde: async () => [],
    marcarInvalidos: async () => undefined, marcarChecklist: async () => undefined,
  };
  const consultas: { proveedorId: string; hasta: string }[] = [];
  const lectura: GmailLecturaRepo = {
    idsRegistrados: async (ids) => ids.filter((id) => mensajes.some((m) => m.id === id)),
    ultimaLectura: async (proveedorId, hasta) => { consultas.push({ proveedorId, hasta }); return "2026-12-08T18:00:00.000Z"; },
  };
  return { repo, lectura, mensajes, documentos, consultas };
}

function google(hilos: GmailHiloApi[], opciones: { fallaHilo?: string; fallaToken?: boolean } = {}) {
  const llamadas: { url: string; init?: RequestInit }[] = [];
  const f = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    llamadas.push({ url, init });
    const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });
    if (url === "https://oauth2.googleapis.com/token") return opciones.fallaToken ? json({ error: "invalid_grant" }, 400) : json({ access_token: "token-de-prueba", expires_in: 3599 });
    if (url.endsWith("/users/me/profile")) return json({ emailAddress: "buzon@gmail.com" });
    if (url.includes("/users/me/threads?")) return json({ threads: hilos.map((h) => ({ id: h.id })) });
    const t = /\/threads\/([^?]+)\?format=full$/.exec(url);
    if (t) return t[1] === opciones.fallaHilo ? json({ error: { code: 500 } }, 500) : json(hilos.find((h) => h.id === t[1]));
    if (url.includes("/attachments/att-1")) return json({ size: 9, data: b64url("%PDF-1.4 ") });
    return json({}, 404);
  }) as typeof fetch;
  return { f, llamadas };
}

const subidas: string[] = [];
const subir = async (ruta: string) => { subidas.push(ruta); };

describe("REQ-11295 leerGmail", () => {
  it("REQ-11295: sin GMAIL_TP_OAUTH queda apagada sola: log «gmail sin credencial» y ninguna llamada a Google", async () => {
    const { repo, lectura } = memoria([base({})]);
    const { f, llamadas } = google([]);
    const logs: string[] = [];
    expect(await leerGmail({ credencial: null, fetch: f, repo, lectura, subir, hoy: HOY, log: (m) => logs.push(m) })).toEqual({ estado: "sin_credencial" });
    expect(llamadas).toHaveLength(0);
    expect(logs.join("\n")).toContain("gmail sin credencial");
  });

  it("REQ-11295: token por refresh_token, consulta con newer_than, guarda lo nuevo como entrante (con «[gmail]») y sube los documentos", async () => {
    const p = base({ ultimoNuestro: "2026-12-01T00:00:00.000Z" });
    const { repo, lectura, mensajes, documentos } = memoria([p], ["<ya@ejemplo-dmc.test>"]);
    const { f, llamadas } = google([hilo("h1", [
      mensaje({ id: "g0", messageId: "<ya@ejemplo-dmc.test>", de: PROVEEDOR_CORREO, para: "comercial@travelpuzzle.com.mx", fechaMs: T - 86_400_000, texto: "ya estaba" }),
      mensaje({ id: "g1", messageId: "<a1@travelpuzzle.com.mx>", de: "adrianrodvar@travelpuzzle.com.mx", para: PROVEEDOR_CORREO, fechaMs: T, texto: "¿Nos mandas la lista?", labels: ["SENT"] }),
      mensaje({ id: "g2", messageId: "<b2@ejemplo-dmc.test>", inReplyTo: "<a1@travelpuzzle.com.mx>", de: PROVEEDOR_CORREO, para: "adrianrodvar@travelpuzzle.com.mx", cc: "claulet@travelpuzzle.com.mx",
        fechaMs: T + 3_600_000, texto: "Aquí va.\n\nEl mié, 9 dic 2026, Adrián <adrianrodvar@travelpuzzle.com.mx> escribió:\n> ¿Nos mandas la lista?", adjuntos: [{ nombre: "Lista.pdf", mime: "application/pdf", id: "att-1", size: 9 }] }),
    ])]);
    const r = await leerGmail({ credencial: CRED, fetch: f, repo, lectura, subir, hoy: HOY });

    const token = llamadas.find((l) => l.url.startsWith("https://oauth2.googleapis.com/token"))!;
    expect(token.init?.method).toBe("POST");
    expect(String(token.init?.body)).toContain("grant_type=refresh_token");
    const lista = decodeURIComponent(llamadas.find((l) => l.url.includes("/threads?"))!.url);
    expect(lista).toContain(`from:${PROVEEDOR_CORREO}`);
    expect(lista).toContain("newer_than:4d");
    expect(llamadas.filter((l) => l.url.includes("/threads/")).every((l) => (l.init?.headers as Record<string, string>).authorization === "Bearer token-de-prueba")).toBe(true);

    expect(r).toMatchObject({ estado: "leido", hilos: 1, nuevos: 2, registrados: 2, documentos: 1, errores: [] });
    const nuevos = mensajes.slice(1);
    expect(nuevos.map((m) => [m.id, m.direccion, m.tipo])).toEqual([["<a1@travelpuzzle.com.mx>", "salida", "manual"], ["<b2@ejemplo-dmc.test>", "entrada", "respuesta"]]);
    expect(nuevos[1].resumen).toBe("[gmail] Aquí va.");
    expect(documentos).toEqual([expect.objectContaining({ mensajeId: "<b2@ejemplo-dmc.test>", id: "proveedores-docs/ejemplo/2026-12-10/lista.pdf" })]);
    expect(subidas).toContain("proveedores-docs/ejemplo/2026-12-10/lista.pdf");
    expect(p).toMatchObject({ etapa: "respondio", ultimoSuyo: new Date(T + 3_600_000).toISOString(), hiloId: "<b2@ejemplo-dmc.test>" });
  });

  it("REQ-11295: un correo más viejo que el último de su lado solo entra al historial (no regresa la etapa ni el hilo)", async () => {
    const p = base({ etapa: "en_alta", ultimoSuyo: "2026-12-11T00:00:00.000Z", hiloId: "<vigente@x.test>" });
    const { repo, lectura, mensajes } = memoria([p]);
    const { f } = google([hilo("h2", [mensaje({ id: "g5", messageId: "<viejo@ejemplo-dmc.test>", de: PROVEEDOR_CORREO, para: "claulet@travelpuzzle.com.mx", fechaMs: T, texto: "Mensaje viejo" })])]);
    const r = await leerGmail({ credencial: CRED, fetch: f, repo, lectura, subir, hoy: HOY });
    expect(r).toMatchObject({ registrados: 1, historicos: 1 });
    expect(mensajes[0]).toMatchObject({ id: "<viejo@ejemplo-dmc.test>", direccion: "entrada", tipo: "respuesta", resumen: "[gmail] Mensaje viejo" });
    expect(p).toMatchObject({ etapa: "en_alta", ultimoSuyo: "2026-12-11T00:00:00.000Z", hiloId: "<vigente@x.test>" });
  });

  it("REQ-11295: un hilo que falla no detiene a los demás; un token inválido lanza (la etapa del cron lo aísla)", async () => {
    const { repo, lectura, mensajes } = memoria([base({})]);
    const { f } = google([hilo("malo", []), hilo("h3", [mensaje({ id: "g6", messageId: "<ok@ejemplo-dmc.test>", de: PROVEEDOR_CORREO, para: "comercial@travelpuzzle.com.mx", fechaMs: T, texto: "Hola" })])], { fallaHilo: "malo" });
    const r = await leerGmail({ credencial: CRED, fetch: f, repo, lectura, subir, hoy: HOY });
    expect(r).toMatchObject({ hilos: 1, registrados: 1 });
    expect((r as { errores: string[] }).errores).toEqual(["hilo malo: gmail 500 en /threads/malo"]);
    expect(mensajes.map((m) => m.id)).toEqual(["<ok@ejemplo-dmc.test>"]);
    const { f: sinToken } = google([], { fallaToken: true });
    await expect(leerGmail({ credencial: CRED, fetch: sinToken, repo, lectura, subir, hoy: HOY })).rejects.toThrow("gmail token 400: invalid_grant");
  });

  it("REQ-11295: lo que no es de un proveedor conocido no se registra ni baja adjuntos; un bloqueado ni se consulta", async () => {
    const { repo, lectura, mensajes, consultas } = memoria([base({}), base({ id: "bloq", correos: ["a@bloq.test"], dominios: [], bloqueado: true })]);
    const { f, llamadas } = google([hilo("h4", [mensaje({ id: "g8", messageId: "<x@desconocido.test>", de: "alguien@desconocido.test", para: "comercial@travelpuzzle.com.mx", fechaMs: T, texto: "spam", adjuntos: [{ nombre: "a.pdf", mime: "application/pdf", id: "att-1", size: 9 }] })])]);
    const r = await leerGmail({ credencial: CRED, fetch: f, repo, lectura, subir, hoy: HOY });
    expect(r).toMatchObject({ nuevos: 1, registrados: 0 });
    expect(mensajes).toHaveLength(0);
    expect(llamadas.some((l) => l.url.includes("/attachments/"))).toBe(false);
    expect(consultas.map((c) => c.proveedorId)).toEqual(["ejemplo"]);
  });
});

type Sqlite = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => unknown[]; run: (...v: unknown[]) => unknown } };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Sqlite };

describe("REQ-11295 createGmailLecturaRepo (SQL sobre ProveedorMensaje, sin migración)", () => {
  it("REQ-11295: ids ya registrados por lotes y última lectura sin contar borradores programados a futuro", async () => {
    const d = new DatabaseSync(":memory:");
    d.exec(`CREATE TABLE "ProveedorMensaje" ("id" TEXT PRIMARY KEY, "proveedorId" TEXT NOT NULL, "direccion" TEXT NOT NULL, "asunto" TEXT NOT NULL DEFAULT '', "resumen" TEXT NOT NULL DEFAULT '', "fecha" TEXT NOT NULL, "tipo" TEXT NOT NULL DEFAULT '')`);
    const ins = d.prepare(`INSERT INTO "ProveedorMensaje" ("id","proveedorId","direccion","fecha") VALUES (?,?,?,?)`);
    ins.run("<a@x.test>", "ejemplo", "entrada", "2026-12-05T00:00:00.000Z");
    ins.run("<b@x.test>", "ejemplo", "salida", "2026-12-09T00:00:00.000Z");
    ins.run("b-futuro", "ejemplo", "salida", "2026-12-14T11:00:00.000Z");
    const db: Db = { all: async <T,>(sql: string, ...p: unknown[]) => d.prepare(sql).all(...p) as T[], run: async (sql: string, ...p: unknown[]) => { d.prepare(sql).run(...p); } };
    const repo = createGmailLecturaRepo(db);
    const muchos = Array.from({ length: 120 }, (_, i) => `<n${i}@x.test>`);
    expect((await repo.idsRegistrados([...muchos, "<b@x.test>", "<a@x.test>"])).sort()).toEqual(["<a@x.test>", "<b@x.test>"]);
    expect(await repo.idsRegistrados([])).toEqual([]);
    expect(await repo.ultimaLectura("ejemplo", HOY)).toBe("2026-12-09T00:00:00.000Z");
    expect(await repo.ultimaLectura("otro", HOY)).toBeNull();
  });
});

describe("REQ-11295 enganche en el cron de proveedores", () => {
  it("REQ-11295: la etapa «gmail» corre aislada (correrEtapa) y antes de la revisión diaria; sin variables nuevas en wrangler", async () => {
    const { readFileSync } = await import("node:fs");
    const ruta = readFileSync("src/app/api/cron/proveedores/route.ts", "utf8");
    const gmail = ruta.indexOf('correrEtapa("gmail"');
    expect(gmail).toBeGreaterThan(-1);
    expect(gmail).toBeLessThan(ruta.indexOf('correrEtapa("revision"'));
    expect(ruta.indexOf("proveedoresEncendido(env)")).toBeLessThan(gmail); // también depende de PROVEEDORES_MILA_ON
    expect(readFileSync("wrangler.jsonc", "utf8")).not.toContain("GMAIL_TP_OAUTH");
  });
});
