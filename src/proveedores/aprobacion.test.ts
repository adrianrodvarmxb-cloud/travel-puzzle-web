// REQ-11156: orquestación de la aprobación por WhatsApp (repo en memoria; sin D1, Resend ni WhatsApp reales).
import { describe, expect, it } from "vitest";
import { aprobarPorWhatsApp, dejarBorrador, enviarVencidos } from "./borradores";
import type { Borrador } from "./lib/borradores";
import type { BorradoresRepo } from "./borrador-repo";
import type { Correo } from "./lib/correo";
import { parsearExpediente } from "./lib/expediente"; // REQ-11302
import { readFileSync } from "node:fs";

function memoria() {
  const filas: Borrador[] = [];
  const repo: BorradoresRepo = {
    async crear(b, ahora) { const f: Borrador = { ...b, estado: "programado", mensajeId: null, nota: "", editadoPor: null, enviadoEn: null, createdAt: ahora, updatedAt: ahora }; filas.push(f); return f; },
    async porId(id) { return filas.find((f) => f.id === id) ?? null; },
    async porEstado(estados) { return filas.filter((f) => estados.includes(f.estado)); },
    async guardar(id, c) { Object.assign(filas.find((f) => f.id === id)!, c); },
  };
  return { repo, filas };
}
const CORREO: Correo = { from: "Mila · Travel Puzzle <comercial@travelpuzzle.com.mx>", to: ["r@tangol.com"], cc: ["claulet@travelpuzzle.com.mx"], subject: "Re: Travel Puzzle · Tangol", text: "Hola Hernán…", inReplyTo: "<h@x>" };
const HOY = "2026-12-11T15:00:00.000Z";
// REQ-11302: expediente INVENTADO en el que r@tangol.com es el canal comercial (seguimiento) acordado en el hilo.
const EXP = parsearExpediente("# Expediente de proveedor — Prueba\n\n## 2. Contactos por función\n\n- Comercial: Persona Inventada, r@tangol.com\n");
const expediente = async () => EXP;
const P = { proveedorId: "tangol", proveedor: "Tangol", tipo: "recordatorio", enviarEn: "2026-12-12T08:00:00.000Z", aprobacion: { contexto: "Lo que revisé:\n• Pendientes: ninguna pregunta abierta.", idioma: "es" } };

async function preparar() {
  const m = memoria(); const avisos: [string, string][] = []; const enviados: Correo[] = [];
  const deps = { repo: m.repo, enviar: async (c: Correo) => { enviados.push(c); return "<m1>"; }, hoy: HOY, siteUrl: "https://travelpuzzle.com.mx", modo: "whatsapp" as const,
    nuevoId: () => "3f2a9c1e-0000-4000-8000-000000000000", avisarPO: async (a: string, t: string) => { avisos.push([a, t]); }, expediente };
  await dejarBorrador(CORREO, P, deps);
  return { m, avisos, enviados, deps };
}

describe("REQ-11156: Mila le manda el borrador a Adri y solo sale con su «sí»", () => {
  it("REQ-11156: en modo «whatsapp» el aviso trae el correo completo, lo revisado y cómo aprobarlo; nada sale ni con el cron", async () => {
    const { avisos, enviados, deps } = await preparar();
    expect(avisos[0][0]).toBe("Aprobar seguimiento a Tangol (B-3F2A9C)");
    expect(avisos[0][1]).toContain("Hola Hernán…");
    expect(avisos[0][1]).toContain("Lo que revisé:");
    expect(avisos[0][1]).toContain("Responde «sí B-3F2A9C» para enviarlo");
    const cron = await enviarVencidos({ ...deps, hoy: "2026-12-13T00:00:00.000Z" }, CORREO.from);
    expect(cron).toEqual({ enviados: 0, vencidos: 0, errores: [], esperan: 1 });
    expect(enviados).toEqual([]);
  });
  it("REQ-11156: «sí B-…» manda ese borrador, solo ese, y queda que lo aprobó el PO por WhatsApp", async () => {
    const { m, enviados, deps } = await preparar();
    const r = await aprobarPorWhatsApp("sí B-3F2A9C", deps, CORREO.from);
    expect(r).toEqual({ ok: true, respuesta: "Enviado B-3F2A9C a r@tangol.com." });
    expect(enviados).toHaveLength(1);
    expect(enviados[0]).toMatchObject({ to: ["r@tangol.com"], subject: CORREO.subject, text: CORREO.text, inReplyTo: "<h@x>" });
    expect(m.filas[0]).toMatchObject({ estado: "enviado", editadoPor: "PO (WhatsApp)", mensajeId: "<m1>" });
    expect(await aprobarPorWhatsApp("sí B-3F2A9C", deps, CORREO.from)).toEqual({ ok: false, respuesta: "No encontré un borrador pendiente con B-3F2A9C (quizá ya salió o se canceló)." });
    expect(enviados).toHaveLength(1);
  });
  it("REQ-11156: «no B-…» lo cancela y nada sale", async () => {
    const { m, enviados, deps } = await preparar();
    expect(await aprobarPorWhatsApp("no B-3F2A9C", deps, CORREO.from)).toEqual({ ok: true, respuesta: "Listo, B-3F2A9C no se manda." });
    expect(m.filas[0]).toMatchObject({ estado: "cancelado", editadoPor: "PO (WhatsApp)" });
    expect(enviados).toEqual([]);
  });
  it("REQ-11156: un texto sin código o con el modo apagado no hace nada", async () => {
    const { m, enviados, deps } = await preparar();
    expect((await aprobarPorWhatsApp("sí", deps, CORREO.from)).ok).toBe(false);
    expect(await aprobarPorWhatsApp("sí B-3F2A9C", { ...deps, modo: "manual" }, CORREO.from)).toEqual({ ok: false, respuesta: "La aprobación por WhatsApp está apagada; usa el panel de borradores." });
    expect(m.filas[0].estado).toBe("programado");
    expect(enviados).toEqual([]);
  });
  it("REQ-11156: si Resend falla, se lo dice a Adri y el borrador queda en «error» (no se reintenta solo)", async () => {
    const { m, deps } = await preparar();
    const r = await aprobarPorWhatsApp("manda B-3F2A9C", { ...deps, enviar: async () => { throw new Error("resend 500"); } }, CORREO.from);
    expect(r).toEqual({ ok: false, respuesta: "No salió B-3F2A9C: 3f2a9c1e-0000-4000-8000-000000000000: resend 500. Revísalo en el panel." });
    expect(m.filas[0].estado).toBe("error");
  });
  it("REQ-11156 (LSP): fuera del modo «whatsapp» el aviso es el de siempre", async () => {
    const m = memoria(); const avisos: string[] = [];
    await dejarBorrador(CORREO, P, { repo: m.repo, enviar: async () => "x", hoy: HOY, siteUrl: "https://s", modo: "manual", nuevoId: () => "b1", avisarPO: async (_a, t) => { avisos.push(t); } });
    expect(avisos[0]).toContain("No sale hasta que lo mandes desde el panel");
  });
});

import { revisionDiaria } from "./diario";
import type { ProveedorFila, ProveedoresRepo } from "./repository";
describe("REQ-11156: la revisión diaria le pasa a la bandeja lo que revisó", () => {
  it("REQ-11156: pendientes abiertas (en español aunque el proveedor sea en inglés), documentos recibidos y lo que falta del alta", async () => {
    const p = { id: "bb", nombre: "Big Bus", tipo: "plataforma", idioma: "en", publicado: true, bloqueado: false, contacto: "Ana", correos: ["a@bigbus.com"], dominios: [], destinos: "", integracion: "desconocida",
      cobro: "desconocido", tiempoRespuesta: "", correosInvalidos: [], zonaHoraria: "Europe/London", checklist: ["cancelacion"], bloqueos: {}, ultimoAsunto: "Travel Puzzle · Big Bus", hiloId: "<h@x>", notas: "",
      etapa: "contactado", recordatorios: 0, ultimoNuestro: "2026-11-02T10:00:00Z",
      preguntas: [{ id: "q1", tema: "tarifas", es: "Tarifas netas 2027", en: "2027 net rates", req: null, desde: "2026-11-14", cerrada: null }] } as unknown as ProveedorFila;
    const repo = { todos: async () => [{ ...p }], guardarEstado: async () => {}, registrarMensaje: async () => {} } as unknown as ProveedoresRepo;
    const recibidos: { aprobacion?: { contexto: string; idioma: string } }[] = [];
    await revisionDiaria({ repo, hoy: "2026-11-09T15:00:00Z", borrador: async (_c, x) => { recibidos.push(x); return { id: "b1", enlace: "https://s/b1", enviarEn: x.enviarEn }; } });
    expect(recibidos).toHaveLength(1);
    expect(recibidos[0].aprobacion?.idioma).toBe("en");
    expect(recibidos[0].aprobacion?.contexto).toContain("• Pendientes (1): Tarifas netas 2027.");
    expect(recibidos[0].aprobacion?.contexto).toContain("• Documentos recibidos (1): Política de cancelación.");
    expect(recibidos[0].aprobacion?.contexto).toContain("• Su última respuesta: no ha contestado.");
    expect(recibidos[0].aprobacion?.contexto).toMatch(/• Falta para el alta \(\d+\): /);
  });
});

describe("REQ-11251: el «sí» no manda lo que rompe el método", () => {
  it("REQ-11251: un borrador con decisión pendiente o con netos no sale con «sí»; el aviso lo dice y no ofrece «sí»", async () => {
    const m = memoria(); const avisos: string[] = []; const enviados: Correo[] = [];
    const deps = { repo: m.repo, enviar: async (c: Correo) => { enviados.push(c); return "<m>"; }, hoy: HOY, siteUrl: "https://s", modo: "whatsapp" as const,
      nuevoId: () => "aaaaaa00-0000", avisarPO: async (_a: string, t: string) => { avisos.push(t); }, expediente };
    await dejarBorrador({ ...CORREO, text: "Hola, confirmen sus net rates. [DECISIÓN PENDIENTE DEL PO: fecha]" }, P, deps);
    expect(avisos[0]).toContain("No se puede aprobar todavía: tiene una decisión tuya pendiente; menciona netos, comisión o markup.");
    expect(avisos[0]).not.toContain("Responde «sí");
    expect(await aprobarPorWhatsApp("sí B-AAAAAA", deps, CORREO.from)).toEqual({ ok: false, respuesta: "No lo mando: tiene una decisión tuya pendiente; menciona netos, comisión o markup. Edítalo en el panel y vuelve a decirme." });
    expect(enviados).toEqual([]);
    expect(m.filas[0].estado).toBe("programado");
  });
  it("REQ-11470: la revisión diaria usa la firma del método, que desde INC-039 es la de Mila Sinclair-Moorhead (REEMPLAZA a REQ-11251)", async () => {
    const p = { id: "fantastica-china", nombre: "Fantástica China", tipo: "dmc", idioma: "es", publicado: true, bloqueado: false, contacto: "Zhou Fan", correos: ["z@fc.cn"], dominios: [], destinos: "", integracion: "desconocida",
      cobro: "desconocido", tiempoRespuesta: "", correosInvalidos: [], zonaHoraria: "Asia/Shanghai", checklist: [], bloqueos: {}, ultimoAsunto: "Travel Puzzle · FC", hiloId: "<h@x>", notas: "",
      etapa: "contactado", recordatorios: 0, ultimoNuestro: "2026-11-02T10:00:00Z" } as unknown as ProveedorFila;
    const repo = { todos: async () => [{ ...p }], guardarEstado: async () => {}, registrarMensaje: async () => {} } as unknown as ProveedoresRepo;
    const textos: string[] = [];
    const { firmaSeguimiento } = await import("./lib/metodo-seguimiento");
    await revisionDiaria({ repo, hoy: "2026-11-09T15:00:00Z", firma: firmaSeguimiento, borrador: async (c, x) => { textos.push(c.text); return { id: "b1", enlace: "e", enviarEn: x.enviarEn }; } });
    expect(textos[0]).toContain("Mila Sinclair-Moorhead\nComercial, equipo de Travel Puzzle");
    expect(textos[0]).not.toContain("Claudia Rodríguez");
    expect(textos[0]).not.toContain("Mila\nDel equipo");
  });
});

describe("REQ-11302: el «sí» no manda a un canal que el convenio o el hilo no autorizan", () => {
  it("REQ-11302: sin expediente (o sin canales) el «sí» no manda y dice por qué", async () => {
    const { m, enviados, deps } = await preparar();
    const r = await aprobarPorWhatsApp("sí B-3F2A9C", { ...deps, expediente: undefined }, CORREO.from);
    expect(r).toEqual({ ok: false, respuesta: "No lo mando: sin canales autorizados en el expediente; confírmalo antes de enviar. Edítalo en el panel y vuelve a decirme." });
    expect(await aprobarPorWhatsApp("sí B-3F2A9C", { ...deps, expediente: async () => "error" as const }, CORREO.from)).toMatchObject({ ok: false });
    expect(enviados).toEqual([]);
    expect(m.filas[0].estado).toBe("programado");
  });
  it("REQ-11302: convenio firmado: un borrador de reserva al correo comercial no sale; al de reservas, sí", async () => {
    const firmado = parsearExpediente(readFileSync("tests/fixtures/proveedores/expediente-canales-firmado.md", "utf8"));
    const correo = { ...CORREO, to: ["marta@rutas-inventadas.example"] };
    const m = memoria(); const enviados: Correo[] = [];
    let n = 0;
    const deps = { repo: m.repo, enviar: async (c: Correo) => { enviados.push(c); return "<m>"; }, hoy: HOY, siteUrl: "https://s", modo: "whatsapp" as const,
      nuevoId: () => ["bbbbbb00-0000", "cccccc00-0000"][n++], avisarPO: async () => {}, expediente: async () => firmado };
    await dejarBorrador(correo, { ...P, tipo: "reserva" }, deps);
    expect(await aprobarPorWhatsApp("sí B-BBBBBB", deps, CORREO.from)).toEqual({ ok: false,
      respuesta: "No lo mando: marta@rutas-inventadas.example no es canal autorizado para reservas según convenio v3.1 firmado. Edítalo en el panel y vuelve a decirme." });
    await dejarBorrador({ ...correo, to: ["reservas@rutas-inventadas.example"] }, { ...P, tipo: "reserva" }, deps);
    expect(await aprobarPorWhatsApp("sí B-CCCCCC", deps, CORREO.from)).toEqual({ ok: true, respuesta: "Enviado B-CCCCCC a reservas@rutas-inventadas.example." });
    expect(enviados.map((c) => c.to)).toEqual([["reservas@rutas-inventadas.example"]]);
  });
  it("REQ-11302: el aviso del borrador muestra los bloqueos de canal que le pasa la revisión diaria", async () => {
    const m = memoria(); const avisos: string[] = [];
    await dejarBorrador(CORREO, { ...P, aprobacion: { ...P.aprobacion, bloqueos: ["r@tangol.com no es canal autorizado para seguimiento según hilo de correo"] } },
      { repo: m.repo, enviar: async () => "x", hoy: HOY, siteUrl: "https://s", modo: "whatsapp", nuevoId: () => "dddddd00", avisarPO: async (_a, t) => { avisos.push(t); } });
    expect(avisos[0]).toContain("No se puede aprobar todavía: r@tangol.com no es canal autorizado para seguimiento según hilo de correo.");
    expect(avisos[0]).not.toContain("Responde «sí");
  });
  it("REQ-11593: en modo «whatsapp» el aviso del borrador trae los botones Enviar / Cancelar con el «sí/no B-…»", async () => {
    const m = memoria(); const opciones: unknown[] = [];
    await dejarBorrador(CORREO, P, { repo: m.repo, enviar: async () => "x", hoy: HOY, siteUrl: "https://s", modo: "whatsapp", nuevoId: () => "dddddd00", avisarPO: async (_a, _t, o) => { opciones.push(o); } });
    expect(opciones[0]).toEqual([{ titulo: "Enviar", comando: "sí B-DDDDDD" }, { titulo: "Cancelar", comando: "no B-DDDDDD" }]);
    const manual: unknown[] = [];
    await dejarBorrador(CORREO, P, { repo: memoria().repo, enviar: async () => "x", hoy: HOY, siteUrl: "https://s", modo: "manual", nuevoId: () => "b1", avisarPO: async (_a, _t, o) => { manual.push(o); } });
    expect(manual[0]).toBeUndefined();
  });
  it("REQ-11302: la revisión diaria cita en «Lo que revisé» la base (hilo de correo) y pasa el bloqueo si el destinatario no es canal", async () => {
    const p = { id: "paseos", nombre: "Paseos", tipo: "dmc", idioma: "es", publicado: true, bloqueado: false, contacto: "Lía", correos: ["lia@paseos-imaginarios.example"], dominios: [], destinos: "", integracion: "desconocida",
      cobro: "desconocido", tiempoRespuesta: "", correosInvalidos: [], zonaHoraria: "America/Mexico_City", checklist: [], bloqueos: {}, ultimoAsunto: "Travel Puzzle · Paseos", hiloId: "<h@x>", notas: "",
      etapa: "contactado", recordatorios: 0, ultimoNuestro: "2026-11-02T10:00:00Z" } as unknown as ProveedorFila;
    const repo = { todos: async () => [{ ...p }], guardarEstado: async () => {}, registrarMensaje: async () => {} } as unknown as ProveedoresRepo;
    const neg = parsearExpediente(readFileSync("tests/fixtures/proveedores/expediente-canales-negociacion.md", "utf8"));
    const recibidos: { aprobacion?: { contexto: string; idioma: string; bloqueos?: string[] } }[] = [];
    const expedientes = { expediente: async () => neg, bitacora: async () => [], anotar: async () => true };
    await revisionDiaria({ repo, hoy: "2026-11-09T15:00:00Z", expedientes, borrador: async (_c, x) => { recibidos.push(x); return { id: "b1", enlace: "e", enviarEn: x.enviarEn }; } });
    expect(recibidos[0].aprobacion?.contexto).toContain("• Canal para seguimiento: autorizado según hilo de correo (convenio en negociación, v4).");
    expect(recibidos[0].aprobacion?.contexto).toContain("– T&C de cancelación y cambios: Cancelaciones: solo por el portal o por API");
    expect(recibidos[0].aprobacion?.bloqueos).toEqual([]);
    recibidos.length = 0;
    await revisionDiaria({ repo: { ...repo, todos: async () => [{ ...p, correos: ["nadie@otro.example"] }] } as unknown as ProveedoresRepo, hoy: "2026-11-09T15:00:00Z", expedientes,
      borrador: async (_c, x) => { recibidos.push(x); return { id: "b2", enlace: "e", enviarEn: x.enviarEn }; } });
    expect(recibidos[0].aprobacion?.bloqueos).toEqual(["nadie@otro.example no es canal autorizado para seguimiento según hilo de correo"]);
  });
});
