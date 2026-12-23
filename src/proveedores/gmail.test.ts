// REQ-11295, REQ-11299: lectura de Gmail (I/O) con fetch falso y repositorio en memoria: sin Google, D1 ni cPanel reales.
// REQ-11299: el script (GitHub Actions) habla con el sitio por `SitioGmail`; aquí el sitio falso llama a las mismas
// funciones que la ruta /api/proveedores/gmail (planGmail, idsRegistrados, registrarGmail → procesarEntrante).
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { leerGmail, planGmail, registrarGmail, sitioHttp, type GmailLecturaRepo, type SitioGmail } from "./gmail";
import { createGmailLecturaRepo, type Db, type ProveedorFila, type ProveedoresRepo } from "./repository";
import { b64url, hilo, mensaje, PROVEEDOR_CORREO } from "./lib/gmail-fixtures";
import { priorizarPlan, rotarPlan, type GmailHiloApi } from "./lib/gmail";

import { expandirWrangler } from "@/site/lib/banderas";
const HOY = "2026-12-11T18:00:00.000Z";
const T = Date.parse("2026-12-10T15:00:00.000Z");
const CRED = { client_id: "id-de-prueba", client_secret: "secreto-de-prueba", refresh_token: "refresh-de-prueba" };

const base = (x: Partial<ProveedorFila>): ProveedorFila => ({
  id: "ejemplo", nombre: "Ejemplo DMC", tipo: "dmc", publicado: false, bloqueado: false, agencyId: null, canal: "correo", idioma: "es", contacto: "",
  correos: [PROVEEDOR_CORREO], dominios: ["ejemplo-dmc.test"], destinos: "", integracion: "desconocida", cobro: "desconocido", tiempoRespuesta: "", correosInvalidos: [],
  zonaHoraria: "America/Mexico_City", checklist: [], bloqueos: {}, ultimoAsunto: null, hiloId: null, notas: "", etapa: "contactado", recordatorios: 0, ...x,
});

const subidas: string[] = [];
const subir = async (ruta: string) => { subidas.push(ruta); };

function memoria(lista: ProveedorFila[], previos: string[] = []) {
  const mensajes: { id: string; proveedorId: string; direccion: string; tipo: string; resumen: string; fecha: string }[] = previos.map((id) => ({ id, proveedorId: "ejemplo", direccion: "entrada", tipo: "respuesta", resumen: "", fecha: "2026-12-01T00:00:00.000Z" }));
  const documentos: { id: string; mensajeId: string }[] = [];
  const repo: ProveedoresRepo = {
    proveedorDeMensaje: async () => null, // REQ-11840
    todos: async () => lista.map((p) => ({ ...p })),
    guardarEstado: async (id, s) => { Object.assign(lista.find((x) => x.id === id)!, s); },
    registrarMensaje: async (m) => { mensajes.push(m); },
    yaRegistrado: async (id) => mensajes.some((m) => m.id === id),
    registrarDocumento: async (d) => { documentos.push(d); },
    mensajesDesde: async () => [], documentosDesde: async () => [],
    marcarInvalidos: async () => undefined, marcarChecklist: async () => undefined, guardarPreguntas: async () => undefined,
    ultimoMensaje: async () => null, // REQ-11289
  };
  const consultas: { proveedorId: string; hasta: string }[] = [];
  const lectura: GmailLecturaRepo = {
    idsRegistrados: async (ids) => ids.filter((id) => mensajes.some((m) => m.id === id)),
    ultimaLectura: async (proveedorId, hasta) => { consultas.push({ proveedorId, hasta }); return "2026-12-08T18:00:00.000Z"; },
  };
  // REQ-11299: el sitio falso hace lo mismo que la ruta del Worker.
  const sitio: SitioGmail = {
    plan: (hoy) => planGmail({ repo, lectura, hoy }),
    registrados: (ids) => lectura.idsRegistrados(ids),
    registrar: (m) => registrarGmail(m, { repo, subir }),
  };
  return { repo, lectura, mensajes, documentos, consultas, sitio };
}

function google(hilos: GmailHiloApi[], opciones: { fallaHilo?: string; fallaToken?: boolean; enviados?: { id: string; messageId: string; para: string }[]; recibidos?: string[] } = {}) {
  const llamadas: { url: string; init?: RequestInit }[] = [];
  const f = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    llamadas.push({ url, init });
    const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });
    if (url === "https://oauth2.googleapis.com/token") return opciones.fallaToken ? json({ error: "invalid_grant" }, 400) : json({ access_token: "token-de-prueba", expires_in: 3599 });
    if (url.endsWith("/users/me/profile")) return json({ emailAddress: "buzon@gmail.com" });
    if (url.includes("/users/me/threads?")) return json({ threads: hilos.map((h) => ({ id: h.id })) });
    if (url.includes("/users/me/messages?") && !decodeURIComponent(url).includes("q=in:sent")) return json({ messages: (opciones.recibidos ?? []).map((threadId) => ({ id: `r-${threadId}`, threadId })) });
    if (url.includes("/users/me/messages?")) return json({ messages: (opciones.enviados ?? []).map((e) => ({ id: e.id })) });
    const m = /\/messages\/([^/?]+)\?format=metadata/.exec(url);
    const e = m && opciones.enviados?.find((x) => x.id === m[1]);
    if (e) return json({ id: e.id, payload: { headers: [{ name: "Message-Id", value: e.messageId }, { name: "To", value: e.para }] } });
    const t = /\/threads\/([^?]+)\?format=full$/.exec(url);
    if (t) return t[1] === opciones.fallaHilo ? json({ error: { code: 500 } }, 500) : json(hilos.find((h) => h.id === t[1]));
    if (url.includes("/attachments/att-1")) return json({ size: 9, data: b64url("%PDF-1.4 ") });
    return json({}, 404);
  }) as typeof fetch;
  return { f, llamadas };
}

describe("REQ-11638 ningún proveedor se queda sin leer", () => {
  it("REQ-11638: aunque el primero que se consulta llene el tope de hilos, en corridas seguidas (cada 30 min) se consulta a todos", async () => {
    const lista = Array.from({ length: 6 }, (_, i) => base({ id: `p${i}`, correos: [`a@p${i}.test`], dominios: [`p${i}.test`] }));
    const { sitio } = memoria(lista);
    const { f, llamadas } = google(Array.from({ length: 15 }, (_, i) => hilo(`h${i}`, []))); // cada consulta llena el tope
    const consultados = new Set<string>();
    for (let k = 0; k < lista.length; k++) {
      llamadas.length = 0;
      await leerGmail({ credencial: CRED, fetch: f, sitio, hoy: new Date(Date.parse(HOY) + k * 30 * 60_000).toISOString() });
      const qs = llamadas.filter((l) => l.url.includes("/users/me/threads?")).map((l) => /p(\d)\.test/.exec(decodeURIComponent(l.url))![0]);
      expect(qs).toHaveLength(1);
      consultados.add(qs[0]);
    }
    expect([...consultados].sort()).toEqual(lista.map((_, i) => `p${i}.test`));
  });

  it("REQ-11661: un proveedor al que Mila le escribió y cuyo envío aún no está registrado se consulta primero, aunque la rotación no le toque", async () => {
    const lista = Array.from({ length: 6 }, (_, i) => base({ id: `p${i}`, correos: [`a@p${i}.test`], dominios: [`p${i}.test`] }));
    const { sitio } = memoria(lista, ["<ya@nuestro>"]);
    const enviados = [
      { id: "g1", messageId: "<nuevo@nuestro>", para: "Ventas <a@p4.test>" }, // sin registrar: p4 va primero
      { id: "g2", messageId: "<ya@nuestro>", para: "a@p2.test" }, // ya registrado: no cambia el orden
      { id: "g3", messageId: "<cliente@nuestro>", para: "cliente@gmail.com" }, // no es proveedor
    ];
    const { f, llamadas } = google(Array.from({ length: 15 }, (_, i) => hilo(`h${i}`, [])), { enviados });
    await leerGmail({ credencial: CRED, fetch: f, sitio, hoy: HOY });
    const lista1 = llamadas.find((l) => l.url.includes("/users/me/messages?"))!;
    expect(decodeURIComponent(lista1.url)).toContain("in:sent newer_than:3d");
    const qs = llamadas.filter((l) => l.url.includes("/users/me/threads?")).map((l) => /p(\d)\.test/.exec(decodeURIComponent(l.url))![0]);
    expect(qs[0]).toBe("p4.test");
  });

  it("REQ-11661: priorizarPlan pone primero a los indicados sin perder ni repetir; si la lista de enviados falla, la corrida sigue con la rotación", async () => {
    const plan = ["a", "b", "c", "d"].map((id) => ({ id }));
    expect(priorizarPlan(plan, ["c", "x"]).map((p) => p.id)).toEqual(["c", "a", "b", "d"]);
    expect(priorizarPlan(plan, [])).toEqual(plan);
    const lista = [base({ id: "p0", correos: ["a@p0.test"], dominios: ["p0.test"] })];
    const { sitio } = memoria(lista);
    const { f } = google([]); // /messages? responde 404
    const r = await leerGmail({ credencial: CRED, fetch: f, sitio, hoy: HOY });
    expect(r).toMatchObject({ estado: "leido", consultas: 1 });
  });

  it("REQ-11638: rotarPlan no pierde ni repite proveedores y con lista vacía regresa vacía", () => {
    const plan = ["a", "b", "c"].map((id) => ({ id }));
    const r = rotarPlan(plan, HOY);
    expect(r.map((x) => x.id).sort()).toEqual(["a", "b", "c"]);
    expect(rotarPlan([], HOY)).toEqual([]);
  });
});

describe("REQ-11295 leerGmail", () => {
  it("REQ-11295: sin la credencial queda apagada sola: log «gmail sin credencial» y ninguna llamada a Google", async () => {
    const { sitio } = memoria([base({})]);
    const { f, llamadas } = google([]);
    const logs: string[] = [];
    expect(await leerGmail({ credencial: null, fetch: f, sitio, hoy: HOY, log: (m) => logs.push(m) })).toEqual({ estado: "sin_credencial" });
    expect(llamadas).toHaveLength(0);
    expect(logs.join("\n")).toContain("gmail sin credencial");
  });

  it("REQ-11295: token por refresh_token, consulta con newer_than, guarda lo nuevo como entrante (con «[gmail]») y sube los documentos", async () => {
    const p = base({ ultimoNuestro: "2026-12-01T00:00:00.000Z" });
    const { sitio, mensajes, documentos } = memoria([p], ["<ya@ejemplo-dmc.test>"]);
    const { f, llamadas } = google([hilo("h1", [
      mensaje({ id: "g0", messageId: "<ya@ejemplo-dmc.test>", de: PROVEEDOR_CORREO, para: "comercial@travelpuzzle.com.mx", fechaMs: T - 86_400_000, texto: "ya estaba" }),
      mensaje({ id: "g1", messageId: "<a1@travelpuzzle.com.mx>", de: "adrianrodvar@travelpuzzle.com.mx", para: PROVEEDOR_CORREO, fechaMs: T, texto: "¿Nos mandas la lista?", labels: ["SENT"] }),
      mensaje({ id: "g2", messageId: "<b2@ejemplo-dmc.test>", inReplyTo: "<a1@travelpuzzle.com.mx>", de: PROVEEDOR_CORREO, para: "adrianrodvar@travelpuzzle.com.mx", cc: "claulet@travelpuzzle.com.mx",
        fechaMs: T + 3_600_000, texto: "Aquí va.\n\nEl mié, 9 dic 2026, Adrián <adrianrodvar@travelpuzzle.com.mx> escribió:\n> ¿Nos mandas la lista?", adjuntos: [{ nombre: "Lista.pdf", mime: "application/pdf", id: "att-1", size: 9 }] }),
    ])]);
    const r = await leerGmail({ credencial: CRED, fetch: f, sitio, hoy: HOY });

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
    expect(p).toMatchObject({ etapa: "respondio", ultimoSuyo: new Date(T + 3_600_000).toISOString(), hiloId: "<a1@travelpuzzle.com.mx> <b2@ejemplo-dmc.test>" /* REQ-11291: hiloId es la cadena del hilo */ });
  });

  it("REQ-11295: un correo más viejo que el último de su lado solo entra al historial (no regresa la etapa ni el hilo)", async () => {
    const p = base({ etapa: "en_alta", ultimoSuyo: "2026-12-11T00:00:00.000Z", hiloId: "<vigente@x.test>" });
    const { sitio, mensajes } = memoria([p]);
    const { f } = google([hilo("h2", [mensaje({ id: "g5", messageId: "<viejo@ejemplo-dmc.test>", de: PROVEEDOR_CORREO, para: "claulet@travelpuzzle.com.mx", fechaMs: T, texto: "Mensaje viejo" })])]);
    const r = await leerGmail({ credencial: CRED, fetch: f, sitio, hoy: HOY });
    expect(r).toMatchObject({ registrados: 1, historicos: 1 });
    expect(mensajes[0]).toMatchObject({ id: "<viejo@ejemplo-dmc.test>", direccion: "entrada", tipo: "respuesta", resumen: "[gmail] Mensaje viejo" });
    expect(p).toMatchObject({ etapa: "en_alta", ultimoSuyo: "2026-12-11T00:00:00.000Z", hiloId: "<vigente@x.test>" });
  });

  it("REQ-11295: un hilo que falla no detiene a los demás; un token inválido lanza (la etapa del cron lo aísla)", async () => {
    const { sitio, mensajes } = memoria([base({})]);
    const { f } = google([hilo("malo", []), hilo("h3", [mensaje({ id: "g6", messageId: "<ok@ejemplo-dmc.test>", de: PROVEEDOR_CORREO, para: "comercial@travelpuzzle.com.mx", fechaMs: T, texto: "Hola" })])], { fallaHilo: "malo" });
    const r = await leerGmail({ credencial: CRED, fetch: f, sitio, hoy: HOY });
    expect(r).toMatchObject({ hilos: 1, registrados: 1 });
    expect((r as { errores: string[] }).errores).toEqual(["hilo malo: gmail 500 en /threads/malo"]);
    expect(mensajes.map((m) => m.id)).toEqual(["<ok@ejemplo-dmc.test>"]);
    const { f: sinToken } = google([], { fallaToken: true });
    await expect(leerGmail({ credencial: CRED, fetch: sinToken, sitio, hoy: HOY })).rejects.toThrow("gmail token 400: invalid_grant");
  });

  it("REQ-11295: lo que no es de un proveedor conocido no se registra ni baja adjuntos; un bloqueado ni se consulta", async () => {
    const { sitio, mensajes, consultas } = memoria([base({}), base({ id: "bloq", correos: ["a@bloq.test"], dominios: [], bloqueado: true })]);
    const { f, llamadas } = google([hilo("h4", [mensaje({ id: "g8", messageId: "<x@desconocido.test>", de: "alguien@desconocido.test", para: "comercial@travelpuzzle.com.mx", fechaMs: T, texto: "spam", adjuntos: [{ nombre: "a.pdf", mime: "application/pdf", id: "att-1", size: 9 }] })])]);
    const r = await leerGmail({ credencial: CRED, fetch: f, sitio, hoy: HOY });
    expect(r).toMatchObject({ nuevos: 1, registrados: 0 });
    expect(mensajes).toHaveLength(0);
    expect(llamadas.some((l) => l.url.includes("/attachments/"))).toBe(false);
    expect(consultas.map((c) => c.proveedorId)).toEqual(["ejemplo"]);
  });

  it("REQ-12254: lo recibido en los últimos 2 días se lee aunque su proveedor no alcance turno, y lo ajeno no consume el tope de mensajes", async () => {
    const m = memoria([base({})], ["<nuestro@tp>"]);
    m.repo.proveedorDeMensaje = async (id) => (id === "<nuestro@tp>" ? "ejemplo" : null);
    const ajenos = Array.from({ length: 45 }, (_, i) => mensaje({ id: `a${i}`, messageId: `<a${i}@x>`, de: "boletin@ajeno.test", para: "comercial@travelpuzzle.com.mx", fechaMs: T - 1000 - i, texto: "x" }));
    const nuevo = mensaje({ id: "g9", messageId: "<r@otro>", de: "nueva@otrodominio.test", para: "comercial@travelpuzzle.com.mx", fechaMs: T, texto: "Minimum annual volume applies." });
    nuevo.payload!.headers!.push({ name: "In-Reply-To", value: "<nuestro@tp>" });
    const g = google([hilo("h1", ajenos), hilo("h9", [nuevo])], { recibidos: ["h1", "h9"] });
    // La búsqueda por proveedor no trae nada: el hilo solo llega por «recibidos».
    const f = (async (input: RequestInfo | URL, init?: RequestInit) => String(input).includes("/users/me/threads?") ? new Response("{}") : g.f(input, init)) as typeof fetch;
    expect(await leerGmail({ credencial: CRED, fetch: f, sitio: m.sitio, hoy: HOY })).toMatchObject({ registrados: 1 });
    expect(m.mensajes.at(-1)).toMatchObject({ id: "<r@otro>", proveedorId: "ejemplo" });
  });

  it("REQ-11840: la respuesta de un contacto nuevo a un hilo registrado sí llega al sitio", async () => {
    const m = memoria([base({})], ["<nuestro@tp>"]);
    m.repo.proveedorDeMensaje = async (id) => (id === "<nuestro@tp>" ? "ejemplo" : null);
    const nuevo = mensaje({ id: "g9", messageId: "<r@otro>", de: "nueva@otrodominio.test", para: "comercial@travelpuzzle.com.mx", fechaMs: T, texto: "Please complete the form." });
    nuevo.payload!.headers!.push({ name: "In-Reply-To", value: "<nuestro@tp>" });
    const { f } = google([hilo("h9", [nuevo])]);
    expect(await leerGmail({ credencial: CRED, fetch: f, sitio: m.sitio, hoy: HOY })).toMatchObject({ registrados: 1 });
    expect(m.mensajes.at(-1)).toMatchObject({ id: "<r@otro>", proveedorId: "ejemplo" });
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

// REQ-11299: archivos .ts/.tsx del código del Worker (src/ fuera de src/scripts y sin pruebas).
function codigoWorker(dir = "src"): string[] {
  const out: string[] = [];
  for (const n of readdirSync(dir)) {
    const ruta = join(dir, n);
    if (statSync(ruta).isDirectory()) { if (ruta !== join("src", "scripts")) out.push(...codigoWorker(ruta)); continue; }
    if (/\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n)) out.push(ruta);
  }
  return out;
}

describe("REQ-11299 la lectura de Gmail corre en GitHub Actions, no en el Worker", () => {
  const SECRETO = ["GMAIL", "TP", "OAUTH"].join("_"); // armado, para que este archivo no cuente como uso

  it("REQ-11299: la credencial de Gmail no aparece en wrangler.jsonc ni en el código del Worker (src/ fuera de src/scripts)", () => {
    expect(expandirWrangler(readFileSync("wrangler.jsonc", "utf8"))).not.toContain(SECRETO);
    const archivos = codigoWorker();
    expect(archivos.length).toBeGreaterThan(100);
    expect(archivos.filter((a) => readFileSync(a, "utf8").includes(SECRETO))).toEqual([]);
    expect(readFileSync("src/scripts/gmail-proveedores.ts", "utf8")).toContain(`env.${SECRETO}`);
  });

  it("REQ-11299: el cron del Worker ya no tiene la etapa gmail; la revisión sigue aislada y detrás de PROVEEDORES_MILA_ON", () => {
    const ruta = readFileSync("src/app/api/cron/proveedores/route.ts", "utf8");
    expect(ruta).not.toContain('correrEtapa("gmail"');
    expect(ruta).not.toContain("leerGmail");
    expect(ruta.indexOf("proveedoresEncendido(env)")).toBeLessThan(ruta.indexOf('correrEtapa("revision"'));
  });

  it("REQ-11299: el workflow corre cada media hora en horario de oficina y a mano, con el secreto de Actions y sin credencial termina en verde", () => {
    const wf = readFileSync(".github/workflows/gmail-proveedores.yml", "utf8");
    expect(wf).toContain("workflow_dispatch");
    expect(wf).toContain('cron: "23,53 14-23 * * 1-5"');
    expect(wf).toContain('cron: "23,53 0-1 * * 2-6"');
    expect(wf).toContain(`${SECRETO}: \${{ secrets.${SECRETO} }}`);
    expect(wf).toContain("MILA_AVISOS_SECRET: ${{ secrets.MILA_AVISOS_SECRET }}");
    expect(wf).toContain("npx tsx src/scripts/gmail-proveedores.ts");
    const script = readFileSync("src/scripts/gmail-proveedores.ts", "utf8");
    expect(script).toMatch(/gmail sin credencial[\s\S]*?return;/);
  });

  it("REQ-11299: la ruta del sitio valida con Zod, pide Bearer y registra por registrarGmail (procesarEntrante)", () => {
    const ruta = readFileSync("src/app/api/proveedores/gmail/route.ts", "utf8");
    expect(ruta).toContain("cronAutorizado(auth, process.env.MILA_AVISOS_SECRET)");
    expect(ruta).toContain("proveedoresEncendido(env)");
    expect(ruta).toContain("Cuerpo.safeParse");
    expect(ruta).toContain("registrarGmail(");
    expect(ruta).toContain("planGmail(");
  });

  it("REQ-11299: sitioHttp manda Bearer y la acción; con proveedores apagado el plan queda vacío; un error del sitio lanza", async () => {
    const llamadas: { url: string; init?: RequestInit }[] = [];
    let respuesta: unknown = { success: true, proveedores: [{ id: "ejemplo", correos: [PROVEEDOR_CORREO], dominios: [], q: "q" }] };
    let status = 200;
    const f = (async (u: RequestInfo | URL, init?: RequestInit) => { llamadas.push({ url: String(u), init }); return new Response(JSON.stringify(respuesta), { status }); }) as typeof fetch;
    const logs: string[] = [];
    const sitio = sitioHttp({ url: "https://sitio.test/", secreto: "secreto-de-prueba", fetch: f, log: (m) => logs.push(m) });
    expect((await sitio.plan(HOY)).map((p) => p.id)).toEqual(["ejemplo"]);
    expect(llamadas[0].url).toBe("https://sitio.test/api/proveedores/gmail");
    expect((llamadas[0].init?.headers as Record<string, string>).authorization).toBe("Bearer secreto-de-prueba");
    expect(JSON.parse(String(llamadas[0].init?.body))).toEqual({ accion: "plan", hoy: HOY });
    respuesta = { success: true, skipped: "proveedores_off" };
    expect(await sitio.plan(HOY)).toEqual([]);
    expect(logs.join("\n")).toContain("proveedores_off");
    respuesta = { error: "Unauthorized" }; status = 401;
    await expect(sitio.registrados(["<a@x.test>"])).rejects.toThrow("sitio 401: Unauthorized");
  });
});
