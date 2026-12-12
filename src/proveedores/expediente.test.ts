// REQ-11296: Mila lee el expediente en R2 y anota en su bitácora cada vez que toca a un proveedor (almacén en memoria;
// sin R2, D1, Resend ni WhatsApp reales). Expediente de ejemplo INVENTADO.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createExpedientes, type AlmacenTexto } from "./expediente";
import { almacenR2 } from "./expediente-r2";
import { bitacoraDesde, subirExpediente } from "./expediente-admin";
import { revisionDiaria } from "./diario";
import { procesarEntrante } from "./entrante";
import { aprobarPorWhatsApp, dejarBorrador, enviarVencidos } from "./borradores";
import type { ProveedorFila, ProveedoresRepo } from "./repository";
import type { Borrador } from "./lib/borradores";
import type { BorradoresRepo } from "./borrador-repo";
import type { Correo } from "./lib/correo";
import { parsearExpediente } from "./lib/expediente"; // REQ-11302

const EJEMPLO = readFileSync("tests/fixtures/proveedores/expediente-ejemplo.md", "utf8");

function almacen(inicial: Record<string, string> = {}) {
  const datos = new Map(Object.entries(inicial));
  const a: AlmacenTexto = { leer: async (k) => datos.get(k) ?? null, escribir: async (k, v) => { datos.set(k, v); } };
  return { a, datos };
}
const caido: AlmacenTexto = { leer: async () => { throw new Error("R2 503"); }, escribir: async () => { throw new Error("R2 503"); } };
const callado = () => {};

describe("REQ-11296: el almacén de expedientes", () => {
  it("REQ-11296: lee el expediente parseado; sin archivo da null; R2 caído da «error» y nunca lanza", async () => {
    const { a } = almacen({ "proveedores/expedientes/ficticios.md": EJEMPLO });
    const ex = createExpedientes(a, callado);
    expect(await ex.expediente("ficticios")).toMatchObject({ proveedor: "Viajes Ficticios del Sur" });
    expect(await ex.expediente("otro")).toBeNull();
    expect(await ex.expediente("../raw")).toBeNull();
    const roto = createExpedientes(caido, callado);
    expect(await roto.expediente("ficticios")).toBe("error");
    expect(await roto.anotar("ficticios", { fecha: "2026-12-11", fuente: "m", resumen: "x" })).toBe(false);
    expect(await roto.bitacora("ficticios")).toEqual([]);
  });
  it("REQ-11296: anotar solo agrega a <slug>.bitacora.md; el expediente no se toca", async () => {
    const { a, datos } = almacen({ "proveedores/expedientes/ficticios.md": EJEMPLO });
    const ex = createExpedientes(a, callado);
    await ex.anotar("ficticios", { fecha: "2026-12-10T10:00:00Z", fuente: "<m1@x>", resumen: "Correo recibido" });
    await ex.anotar("ficticios", { fecha: "2026-12-11T10:00:00Z", fuente: "B-AAAAAA", resumen: "Borrador creado" });
    expect(datos.get("proveedores/expedientes/ficticios.md")).toBe(EJEMPLO);
    expect(await ex.bitacora("ficticios", "2026-12-11")).toEqual([{ fecha: "2026-12-11T10:00:00Z", fuente: "B-AAAAAA", resumen: "Borrador creado" }]);
  });
  it("REQ-11296: el adaptador de R2 solo toca claves bajo proveedores/expedientes/ (nunca raw/ ni source/)", async () => {
    const puestos: string[] = [];
    const r2 = almacenR2({ get: async () => ({ text: async () => "hola" }), put: async (k) => { puestos.push(k); } });
    expect(await r2.leer("proveedores/expedientes/x.md")).toBe("hola");
    await expect(r2.leer("raw/freetour/1.json")).rejects.toThrow(/fuera de/);
    await expect(r2.escribir("source/a.pdf", "x")).rejects.toThrow(/fuera de/);
    await expect(r2.escribir("proveedores/expedientes/../../raw/x", "x")).rejects.toThrow(/fuera de/);
    await r2.escribir("proveedores/expedientes/x.bitacora.md", "y");
    expect(puestos).toEqual(["proveedores/expedientes/x.bitacora.md"]);
  });
});

describe("REQ-11296: rutas admin de sincronía con el Proyecto", () => {
  it("REQ-11296: PUT sube el .md vigente; rechaza slug malo, texto que no es expediente y entornos sin R2", async () => {
    const { a, datos } = almacen();
    const ex = createExpedientes(a, callado);
    expect(await subirExpediente("ficticios", EJEMPLO, ex)).toMatchObject({ status: 200, json: { ok: true, slug: "ficticios" } });
    expect(datos.get("proveedores/expedientes/ficticios.md")).toBe(EJEMPLO);
    expect((await subirExpediente("../raw", EJEMPLO, ex)).status).toBe(400);
    expect((await subirExpediente("ficticios", "hola", ex)).status).toBe(400);
    expect((await subirExpediente("ficticios", "", ex)).status).toBe(400);
    expect((await subirExpediente("ficticios", EJEMPLO, undefined)).status).toBe(503);
    expect((await subirExpediente("ficticios", EJEMPLO, createExpedientes(caido, callado))).status).toBe(502);
  });
  it("REQ-11296: GET entrega las entradas desde la fecha pedida", async () => {
    const { a } = almacen();
    const ex = createExpedientes(a, callado);
    await ex.anotar("ficticios", { fecha: "2026-12-10T10:00:00Z", fuente: "m1", resumen: "uno" });
    await ex.anotar("ficticios", { fecha: "2026-12-11T10:00:00Z", fuente: "m2", resumen: "dos" });
    expect(await bitacoraDesde("ficticios", "2026-12-11T00:00:00Z", ex)).toEqual({ status: 200, json: { ok: true, slug: "ficticios", desde: "2026-12-11T00:00:00Z", entradas: [{ fecha: "2026-12-11T10:00:00Z", fuente: "m2", resumen: "dos" }] } });
    expect((await bitacoraDesde("ficticios", null, ex)).json.entradas).toHaveLength(2);
    expect((await bitacoraDesde("ficticios", "ayer", ex)).status).toBe(400);
    expect((await bitacoraDesde("ficticios", null, undefined)).status).toBe(503);
  });
  it("REQ-11296: las dos rutas usan el patrón de autenticación de las rutas cron (CRON_SECRET en tiempo constante) o ADMIN, y la bandera PROVEEDORES_MILA_ON", () => {
    for (const r of ["expediente", "bitacora"]) {
      const src = readFileSync(`src/app/api/admin/proveedores/[slug]/${r}/route.ts`, "utf8");
      expect(src).toMatch(/cronAutorizado\(request\.headers\.get\('authorization'\), process\.env\.CRON_SECRET\) && !\(await requireAdmin\(\)\)/);
      expect(src).toMatch(/proveedoresEncendido\(env\)/);
    }
  });
});

const fila = (x: Partial<ProveedorFila>) => ({ id: "ficticios", nombre: "Viajes Ficticios", tipo: "dmc", idioma: "en", publicado: true, bloqueado: false, contacto: "Laura", correos: ["laura@ficticios.example"],
  dominios: ["ficticios.example"], destinos: "", integracion: "desconocida", cobro: "desconocido", tiempoRespuesta: "", correosInvalidos: [], zonaHoraria: "America/Mexico_City", checklist: [], bloqueos: {},
  ultimoAsunto: "Travel Puzzle · Ficticios", hiloId: "<h@x>", notas: "", etapa: "contactado", recordatorios: 0, ultimoNuestro: "2026-11-02T10:00:00Z", ...x }) as unknown as ProveedorFila;

async function revisar(ex: ReturnType<typeof createExpedientes> | undefined) {
  const repo = { todos: async () => [fila({})], guardarEstado: async () => {}, registrarMensaje: async () => {} } as unknown as ProveedoresRepo;
  const contextos: string[] = [];
  const r = await revisionDiaria({ repo, hoy: "2026-11-09T15:00:00Z", expedientes: ex,
    borrador: async (_c, x) => { contextos.push(x.aprobacion?.contexto ?? ""); return { id: "3f2a9c1e-0000", enlace: "https://s/b1", enviarEn: x.enviarEn }; } });
  return { r, contextos };
}

describe("REQ-11296: la revisión diaria cita el expediente y anota el borrador", () => {
  it("REQ-11296: «Lo que revisé» trae pendientes abiertos y la última entrada; la bitácora recibe el borrador con su código B-…", async () => {
    const { a, datos } = almacen({ "proveedores/expedientes/ficticios.md": EJEMPLO });
    const { r, contextos } = await revisar(createExpedientes(a, callado));
    expect(r.enviados).toBe(1);
    expect(contextos[0]).toContain("Lo que revisé:");
    expect(contextos[0]).toContain("– Pendientes abiertos (2): Tarifario 2027 por temporada");
    expect(contextos[0]).toContain("– Última entrada: 10 dic 2026 09:15 CDMX");
    expect(datos.get("proveedores/expedientes/ficticios.bitacora.md")).toMatch(/- 2026-11-09T15:00:00Z · B-3F2A9C · Borrador de recordatorio creado: «.+», programado /);
  });
  it("REQ-11296: sin expediente en R2 sigue como hoy y lo dice en el aviso", async () => {
    const { a } = almacen();
    const { r, contextos } = await revisar(createExpedientes(a, callado));
    expect(r.enviados).toBe(1);
    expect(contextos[0]).toContain("• Expediente: no está en R2 todavía; seguí con lo del sistema.");
  });
  it("REQ-11296: si R2 falla, la revisión no se cae: el borrador sale igual y el aviso lo dice", async () => {
    const { r, contextos } = await revisar(createExpedientes(caido, callado));
    expect(r).toMatchObject({ enviados: 1, errores: [] });
    expect(contextos[0]).toContain("• Expediente: no pude leerlo en R2");
  });
  it("REQ-11296 (LSP): sin expedientes (bandera apagada) el contexto es el de hoy", async () => {
    const { contextos } = await revisar(undefined);
    expect(contextos[0]).not.toContain("Expediente");
  });
});

describe("REQ-11296: correo recibido, enviado y cancelado quedan en la bitácora", () => {
  it("REQ-11296: un correo del proveedor se anota con su Message-ID, asunto y documentos (nunca el cuerpo)", async () => {
    const { a, datos } = almacen();
    const ex = createExpedientes(a, callado);
    const lista = [fila({})];
    const repo = { todos: async () => lista, guardarEstado: async () => {}, registrarMensaje: async () => {}, yaRegistrado: async () => false, registrarDocumento: async () => {}, marcarChecklist: async () => {} } as unknown as ProveedoresRepo;
    const r = await procesarEntrante({ messageId: "<r1@ficticios.example>", fecha: "2026-12-11T09:00:00Z", de: "laura@ficticios.example", para: ["comercial@travelpuzzle.com.mx"], cc: [],
      asunto: "Re: Travel Puzzle · Ficticios", texto: "Nuestra cuenta es 1234567890", adjuntos: [{ nombre: "Tarifario 2027.pdf", tipo: "application/pdf", contenido: new Uint8Array([1]) }] },
    { repo, subir: async () => {}, anotar: ex.anotar });
    expect(r).toMatchObject({ estado: "registrado", documentos: 1 });
    const b = datos.get("proveedores/expedientes/ficticios.bitacora.md")!;
    expect(b).toContain("- 2026-12-11T09:00:00Z · r1@ficticios.example · Correo recibido: «Re: Travel Puzzle - Ficticios», 1 documento(s)");
    expect(b).not.toContain("1234567890");
  });
  it("REQ-11296: si R2 falla al anotar, el correo se registra igual", async () => {
    const lista = [fila({})];
    const repo = { todos: async () => lista, guardarEstado: async () => {}, registrarMensaje: async () => {}, yaRegistrado: async () => false, registrarDocumento: async () => {}, marcarChecklist: async () => {} } as unknown as ProveedoresRepo;
    const r = await procesarEntrante({ messageId: "<r2@x>", fecha: "2026-12-11T09:00:00Z", de: "laura@ficticios.example", para: [], cc: [], asunto: "Re", texto: "", adjuntos: [] },
      { repo, subir: async () => {}, anotar: async () => { throw new Error("R2 503"); } });
    expect(r).toMatchObject({ estado: "registrado" });
  });

  function bandeja() {
    const filas: Borrador[] = [];
    const repo: BorradoresRepo = {
      async crear(b, ahora) { const f: Borrador = { ...b, estado: "programado", mensajeId: null, nota: "", editadoPor: null, enviadoEn: null, createdAt: ahora, updatedAt: ahora }; filas.push(f); return f; },
      async porId(id) { return filas.find((f) => f.id === id) ?? null; },
      async porEstado(estados) { return filas.filter((f) => estados.includes(f.estado)); },
      async guardar(id, c) { Object.assign(filas.find((f) => f.id === id)!, c); },
    };
    return repo;
  }
  const CORREO: Correo = { from: "Travel Puzzle <comercial@travelpuzzle.com.mx>", to: ["laura@ficticios.example"], cc: [], subject: "Re: Travel Puzzle · Ficticios", text: "Hello Laura…" };
  const P = { proveedorId: "ficticios", proveedor: "Ficticios", tipo: "recordatorio", enviarEn: "2026-12-12T08:00:00.000Z", aprobacion: { contexto: "Lo que revisé:", idioma: "en" } };

  it("REQ-11296: «sí B-…» deja «aprobado por el PO y enviado» con el código y el Message-ID", async () => {
    const { a, datos } = almacen();
    const ex = createExpedientes(a, callado);
    const deps = { repo: bandeja(), enviar: async () => "<m1@resend>", hoy: "2026-12-11T15:00:00.000Z", siteUrl: "https://s", modo: "whatsapp" as const, nuevoId: () => "3f2a9c1e-0000", anotar: ex.anotar,
      expediente: async () => parsearExpediente(EJEMPLO) /* REQ-11302: laura@ es su canal comercial */ };
    await dejarBorrador(CORREO, P, deps);
    expect((await aprobarPorWhatsApp("sí B-3F2A9C", deps, CORREO.from)).ok).toBe(true);
    expect(datos.get("proveedores/expedientes/ficticios.bitacora.md")).toContain("· B-3F2A9C m1@resend · Borrador aprobado por el PO y enviado (recordatorio): «Re: Travel Puzzle - Ficticios»");
  });
  it("REQ-11296: «no B-…» deja el recordatorio cancelado; el envío a su hora también se anota", async () => {
    const { a, datos } = almacen();
    const ex = createExpedientes(a, callado);
    const deps = { repo: bandeja(), enviar: async () => "<m2@resend>", hoy: "2026-12-11T15:00:00.000Z", siteUrl: "https://s", modo: "whatsapp" as const, nuevoId: () => "3f2a9c1e-0000", anotar: ex.anotar };
    await dejarBorrador(CORREO, P, deps);
    await aprobarPorWhatsApp("no B-3F2A9C", deps, CORREO.from);
    expect(datos.get("proveedores/expedientes/ficticios.bitacora.md")).toContain("· B-3F2A9C · Borrador de recordatorio cancelado por PO (WhatsApp): «Re: Travel Puzzle - Ficticios»");
    const auto = { ...deps, repo: bandeja(), modo: "auto" as const, nuevoId: () => "aaaaaa00-0000" };
    await dejarBorrador(CORREO, { ...P, enviarEn: "2026-12-11T14:00:00.000Z" }, auto);
    expect((await enviarVencidos(auto, CORREO.from)).enviados).toBe(1);
    expect(datos.get("proveedores/expedientes/ficticios.bitacora.md")).toContain("· B-AAAAAA m2@resend · Borrador enviado a su hora (recordatorio)");
  });
});
