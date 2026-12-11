// REQ-11156: orquestación de la aprobación por WhatsApp (repo en memoria; sin D1, Resend ni WhatsApp reales).
import { describe, expect, it } from "vitest";
import { aprobarPorWhatsApp, dejarBorrador, enviarVencidos } from "./borradores";
import type { Borrador } from "./lib/borradores";
import type { BorradoresRepo } from "./borrador-repo";
import type { Correo } from "./lib/correo";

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
const P = { proveedorId: "tangol", proveedor: "Tangol", tipo: "recordatorio", enviarEn: "2026-12-12T08:00:00.000Z", aprobacion: { contexto: "Lo que revisé:\n• Pendientes: ninguna pregunta abierta.", idioma: "es" } };

async function preparar() {
  const m = memoria(); const avisos: [string, string][] = []; const enviados: Correo[] = [];
  const deps = { repo: m.repo, enviar: async (c: Correo) => { enviados.push(c); return "<m1>"; }, hoy: HOY, siteUrl: "https://travelpuzzle.com.mx", modo: "whatsapp" as const,
    nuevoId: () => "3f2a9c1e-0000-4000-8000-000000000000", avisarPO: async (a: string, t: string) => { avisos.push([a, t]); } };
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
      nuevoId: () => "aaaaaa00-0000", avisarPO: async (_a: string, t: string) => { avisos.push(t); } };
    await dejarBorrador({ ...CORREO, text: "Hola, confirmen sus net rates. [DECISIÓN PENDIENTE DEL PO: fecha]" }, P, deps);
    expect(avisos[0]).toContain("No se puede aprobar todavía: tiene una decisión tuya pendiente; menciona netos, comisión o markup.");
    expect(avisos[0]).not.toContain("Responde «sí");
    expect(await aprobarPorWhatsApp("sí B-AAAAAA", deps, CORREO.from)).toEqual({ ok: false, respuesta: "No lo mando: tiene una decisión tuya pendiente; menciona netos, comisión o markup. Edítalo en el panel y vuelve a decirme." });
    expect(enviados).toEqual([]);
    expect(m.filas[0].estado).toBe("programado");
  });
  it("REQ-11251: la revisión diaria usa la firma del método cuando se la pasan (si no, la de Mila)", async () => {
    const p = { id: "fantastica-china", nombre: "Fantástica China", tipo: "dmc", idioma: "es", publicado: true, bloqueado: false, contacto: "Zhou Fan", correos: ["z@fc.cn"], dominios: [], destinos: "", integracion: "desconocida",
      cobro: "desconocido", tiempoRespuesta: "", correosInvalidos: [], zonaHoraria: "Asia/Shanghai", checklist: [], bloqueos: {}, ultimoAsunto: "Travel Puzzle · FC", hiloId: "<h@x>", notas: "",
      etapa: "contactado", recordatorios: 0, ultimoNuestro: "2026-11-02T10:00:00Z" } as unknown as ProveedorFila;
    const repo = { todos: async () => [{ ...p }], guardarEstado: async () => {}, registrarMensaje: async () => {} } as unknown as ProveedoresRepo;
    const textos: string[] = [];
    const { firmaSeguimiento } = await import("./lib/metodo-seguimiento");
    await revisionDiaria({ repo, hoy: "2026-11-09T15:00:00Z", firma: firmaSeguimiento, borrador: async (c, x) => { textos.push(c.text); return { id: "b1", enlace: "e", enviarEn: x.enviarEn }; } });
    expect(textos[0]).toContain("Claudia Rodríguez");
    expect(textos[0]).not.toContain("Mila\nDel equipo");
  });
});
