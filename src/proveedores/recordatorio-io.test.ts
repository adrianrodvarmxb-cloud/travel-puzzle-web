// REQ-11286, REQ-11287: el recordatorio con fecha en la revisión diaria (repositorio en memoria; sin D1 ni Resend).
import { describe, expect, it } from "vitest";
import { revisionDiaria } from "./diario";
import { fijarRecordatorio } from "./recordatorio";
import type { ProveedorFila, ProveedoresRepo } from "./repository";
import type { RecordatoriosRepo } from "./recordatorio-repo";
import type { MensajeHilo } from "./lib/ya-respondido";
import type { Correo } from "./lib/correo";

const base = (x: Partial<ProveedorFila>): ProveedorFila => ({
  id: "p", nombre: "P", tipo: "dmc", publicado: false, bloqueado: false, agencyId: null, canal: "correo", idioma: "es", contacto: "",
  correos: [], dominios: [], destinos: "", integracion: "desconocida", cobro: "desconocido", tiempoRespuesta: "", correosInvalidos: [], zonaHoraria: "America/Mexico_City", checklist: [], bloqueos: {}, ultimoAsunto: null, hiloId: null, notas: "", etapa: "por_contactar", recordatorios: 0, ...x,
});

// Fantástica China: nuestro correo de cierre del 10 dic (14:05 CDMX) con 3 peticiones; el PO fijó recordar el 15 dic.
const CIERRE = "Para cerrar, solo necesitamos:\n1. El PDF del acuerdo v6 firmado por el Sr. Zhou Fan.\n2. El Anexo 4 en su hoja membretada, firmado.\n3. El número de asistencia en destino que aparecerá en el voucher.";
const fch = (x: Partial<ProveedorFila> = {}) => base({ id: "fantastica-china", nombre: "Fantástica China", correos: ["zhoufan@fantasticachina.com"], contacto: "Zhou Fan",
  etapa: "contactado", ultimoNuestro: "2026-12-10T20:05:00Z", ultimoAsunto: "Re: Travel Puzzle – Acuerdo v5", hiloId: "<1a2618f8854055c6@mail>", recordatorios: 0,
  recordarEl: "2026-12-15", recordarMotivo: "Decisión del PO del 11 dic: solo si no han contestado", ...x });

function memoria(lista: ProveedorFila[], hilo: MensajeHilo[]) {
  const fijados: { id: string; recordarEl: string | null; motivo: string }[] = [];
  const repo: ProveedoresRepo = {
    proveedorDeMensaje: async () => null, // REQ-11840
    todos: async () => lista.map((p) => ({ ...p })),
    guardarEstado: async (id, s) => { Object.assign(lista.find((x) => x.id === id)!, s); },
    registrarMensaje: async (m) => { hilo.push({ direccion: m.direccion, fecha: m.fecha, texto: m.resumen, tipo: m.tipo }); },
    yaRegistrado: async () => false,
    registrarDocumento: async () => {},
    mensajesDesde: async () => [],
    documentosDesde: async () => [],
    marcarInvalidos: async () => {},
    marcarChecklist: async () => {}, guardarPreguntas: async () => {},
    ultimoMensaje: async () => null, // REQ-11289
  };
  const recordatorios: RecordatoriosRepo = {
    mensajesDe: async () => hilo.map((m) => ({ ...m })),
    fijar: async (id, recordarEl, motivo) => { fijados.push({ id, recordarEl, motivo }); const p = lista.find((x) => x.id === id)!; p.recordarEl = recordarEl; p.recordarMotivo = motivo; },
  };
  return { repo, recordatorios, fijados, lista };
}

const buzon = (enviados: { correo: Correo; contexto?: string }[]) => async (c: Correo, p: { enviarEn: string; aprobacion?: { contexto: string } }) => {
  enviados.push({ correo: c, contexto: p.aprobacion?.contexto });
  return { id: `b${enviados.length}`, enlace: `https://travelpuzzle.com.mx/admin/borradores#b${enviados.length}`, enviarEn: p.enviarEn };
};

describe("REQ-11286: recordatorio con fecha en la revisión diaria", () => {
  it("REQ-11286: Fantástica China, el 14 dic: espera la fecha del PO (no manda nada)", async () => {
    const m = memoria([fch()], [{ direccion: "salida", fecha: "2026-12-10T20:05:00Z", texto: CIERRE }]);
    const enviados: { correo: Correo }[] = [];
    const r = await revisionDiaria({ repo: m.repo, recordatorios: m.recordatorios, hoy: "2026-12-14T16:00:00Z", borrador: buzon(enviados) });
    expect(enviados).toHaveLength(0);
    expect(r.enviados).toBe(0);
    expect(m.fijados).toEqual([]);
  });

  it("REQ-11286: Fantástica China, el 15 dic sin respuesta: deja el borrador en la bandeja (nunca envía), repite los 3 puntos y se quita la fecha", async () => {
    const m = memoria([fch()], [{ direccion: "salida", fecha: "2026-12-10T20:05:00Z", texto: CIERRE }]);
    const enviados: { correo: Correo; contexto?: string }[] = [];
    const avisos: string[] = [];
    const r = await revisionDiaria({ repo: m.repo, recordatorios: m.recordatorios, hoy: "2026-12-15T16:00:00Z", borrador: buzon(enviados), avisarPO: async (a) => { avisos.push(a); } });
    expect(r.enviados).toBe(1);
    expect(r.borradores).toHaveLength(1);
    expect(r.borradores[0].tipo).toBe("recordatorio");
    const c = enviados[0].correo;
    expect(c.to).toEqual(["zhoufan@fantasticachina.com"]);
    expect(c.subject).toContain("Travel Puzzle – Acuerdo v5"); // mismo hilo (In-Reply-To) y asunto de la plantilla de hoy
    expect(c.text).toContain("Para cerrar, solo necesitamos:");
    expect(c.text).toContain("1. El PDF del acuerdo v6 firmado");
    expect(c.text).toContain("3. El número de asistencia en destino");
    expect(c.text).not.toContain("Decisión del PO"); // el motivo es interno
    expect(enviados[0].contexto).toContain("Recordatorio con fecha: 2026-12-15, porque no han contestado nuestro correo del 2026-12-10");
    expect(enviados[0].contexto).toContain("Sin contestar (3)");
    expect(m.fijados).toEqual([{ id: "fantastica-china", recordarEl: null, motivo: "borrador 2026-12-15" }]);
    expect(avisos).toEqual([]);
    // La siguiente vuelta no lo repite (ya no hay fecha y nuestro último correo es el borrador).
    const otra: { correo: Correo }[] = [];
    await revisionDiaria({ repo: m.repo, recordatorios: m.recordatorios, hoy: "2026-12-16T16:00:00Z", borrador: buzon(otra) });
    expect(otra).toHaveLength(0);
  });

  it("REQ-11286: si contestan antes del 15, el recordatorio se cancela solo («contestó») y se avisa al PO con lo que dijeron (A6)", async () => {
    const m = memoria([fch({ ultimoSuyo: "2026-12-12T02:00:00Z", etapa: "respondio" })], [
      { direccion: "salida", fecha: "2026-12-10T20:05:00Z", texto: CIERRE },
      { direccion: "entrada", fecha: "2026-12-12T02:00:00Z", texto: "Estamos en temporada alta; firmamos la próxima semana.", tipo: "respuesta" },
    ]);
    const enviados: { correo: Correo }[] = [];
    const avisos: { a: string; t: string }[] = [];
    const r = await revisionDiaria({ repo: m.repo, recordatorios: m.recordatorios, hoy: "2026-12-15T16:00:00Z", borrador: buzon(enviados), avisarPO: async (a, t) => { avisos.push({ a, t }); } });
    expect(enviados).toHaveLength(0);
    expect(m.fijados).toEqual([{ id: "fantastica-china", recordarEl: null, motivo: "contestó" }]);
    expect(avisos).toHaveLength(1);
    expect(avisos[0].t).toContain("motivo «contestó»");
    expect(avisos[0].t).toContain("temporada alta");
    expect(r.avisos).toEqual(["fantastica-china: Fantástica China: recordatorio cancelado (contestó)"]);
  });

  it("REQ-11287 (A6): si el estado no lo refleja pero el último mensaje del hilo es del proveedor, no hay borrador y se avisa al PO", async () => {
    const m = memoria([fch()], [
      { direccion: "salida", fecha: "2026-12-10T20:05:00Z", texto: CIERRE },
      { direccion: "entrada", fecha: "2026-12-14T02:00:00Z", texto: "Les mando el número de asistencia mañana.", tipo: "respuesta" },
    ]);
    const enviados: { correo: Correo }[] = [];
    const avisos: string[] = [];
    await revisionDiaria({ repo: m.repo, recordatorios: m.recordatorios, hoy: "2026-12-15T16:00:00Z", borrador: buzon(enviados), avisarPO: async (_a, t) => { avisos.push(t); } });
    expect(enviados).toHaveLength(0);
    expect(avisos[0]).toContain("Fantástica China contestó el 2026-12-14");
    expect(avisos[0]).toContain("número de asistencia mañana");
  });

  it("REQ-11287: el recordatorio con fecha solo repite lo «sin contestar» y «a medias» (lo contestado no se repite)", async () => {
    const m = memoria([fch()], [
      { direccion: "salida", fecha: "2026-12-08T20:05:00Z", texto: "x" },
      { direccion: "entrada", fecha: "2026-12-09T02:00:00Z", texto: "El número de asistencia en destino que aparecerá en el voucher es el de nuestra oficina de Beijing.", tipo: "respuesta" },
      { direccion: "salida", fecha: "2026-12-10T20:05:00Z", texto: CIERRE },
    ]);
    // Los puntos se piden desde el 10 dic; la respuesta del 9 es anterior, así que no cuenta: los 3 se repiten.
    const enviados: { correo: Correo; contexto?: string }[] = [];
    await revisionDiaria({ repo: m.repo, recordatorios: m.recordatorios, hoy: "2026-12-15T16:00:00Z", borrador: buzon(enviados) });
    expect(enviados[0].correo.text).toContain("3. El número de asistencia");
  });

  it("REQ-11287 (A7): con preguntas en la ficha ya contestadas todas en el hilo, no hay borrador: solo aviso al PO", async () => {
    const preguntas = [{ id: "asistencia", tema: "alta" as const, es: "Número de asistencia en destino para el voucher.", en: "Emergency assistance number for the voucher.", req: null, desde: "2026-12-10", cerrada: null }];
    const m = memoria([fch({ preguntas, ultimoSuyo: "2026-12-09T00:00:00Z" })], [
      { direccion: "entrada", fecha: "2026-12-11T02:00:00Z", texto: "El número de asistencia en destino para el voucher es el de la oficina de Beijing.", tipo: "respuesta" },
      { direccion: "salida", fecha: "2026-12-11T20:05:00Z", texto: "Gracias, lo anotamos." },
    ]);
    const enviados: { correo: Correo }[] = [];
    const avisos: string[] = [];
    await revisionDiaria({ repo: m.repo, recordatorios: m.recordatorios, hoy: "2026-12-15T16:00:00Z", borrador: buzon(enviados), avisarPO: async (a) => { avisos.push(a); } });
    expect(enviados).toHaveLength(0);
    expect(avisos).toEqual(["Fantástica China: ya respondió todo"]);
    expect(m.fijados[0].motivo).toBe("ya respondió todo");
  });

  it("REQ-11286: con recordarEl vacío todo sigue igual que hoy (el recordatorio de 5 días hábiles sale como siempre)", async () => {
    const m = memoria([fch({ recordarEl: null, recordarMotivo: "" })], [{ direccion: "salida", fecha: "2026-12-10T20:05:00Z", texto: CIERRE }]);
    const enviados: { correo: Correo }[] = [];
    expect((await revisionDiaria({ repo: m.repo, recordatorios: m.recordatorios, hoy: "2026-12-16T16:00:00Z", borrador: buzon(enviados) })).enviados).toBe(0); // 4 días hábiles
    const r = await revisionDiaria({ repo: m.repo, recordatorios: m.recordatorios, hoy: "2026-12-17T16:00:00Z", borrador: buzon(enviados) }); // 5 días hábiles
    expect(r.enviados).toBe(1);
    expect(m.fijados).toEqual([]);
    expect(r.avisos).toBeUndefined();
  });

  it("REQ-11286: mientras espera la fecha del PO, el recordatorio automático de 5 días no se adelanta", async () => {
    const m = memoria([fch({ recordarEl: "2026-12-21" })], [{ direccion: "salida", fecha: "2026-12-10T20:05:00Z", texto: CIERRE }]);
    const enviados: { correo: Correo }[] = [];
    expect((await revisionDiaria({ repo: m.repo, recordatorios: m.recordatorios, hoy: "2026-12-17T16:00:00Z", borrador: buzon(enviados) })).enviados).toBe(0);
  });
});

describe("REQ-11286: fijar el recordatorio (lo que llama la ruta admin)", () => {
  const deps = (lista: ProveedorFila[], fijados: unknown[]) => ({ hoy: "2026-12-11T18:00:00Z", proveedor: async (id: string) => lista.find((p) => p.id === id) ?? null,
    recordatorios: { fijar: async (id: string, el: string | null, motivo: string) => { fijados.push({ id, el, motivo }); } } });

  it("REQ-11286: fija Fantástica China para el 15 dic con su motivo", async () => {
    const fijados: unknown[] = [];
    const r = await fijarRecordatorio("fantastica-china", { recordarEl: "2026-12-15", motivo: "Si no contestan el correo del 10 dic" }, deps([fch({ recordarEl: null })], fijados));
    expect(r).toEqual({ ok: true, proveedorId: "fantastica-china", recordarEl: "2026-12-15", recordarMotivo: "Si no contestan el correo del 10 dic" });
    expect(fijados).toEqual([{ id: "fantastica-china", el: "2026-12-15", motivo: "Si no contestan el correo del 10 dic" }]);
  });

  it("REQ-11286: fecha inválida → 400; proveedor que no existe → 404; en ninguno escribe", async () => {
    const fijados: unknown[] = [];
    expect(await fijarRecordatorio("fantastica-china", { recordarEl: "2026-12-01" }, deps([fch()], fijados))).toMatchObject({ ok: false, status: 400 });
    expect(await fijarRecordatorio("nadie", { recordarEl: "2026-12-15" }, deps([fch()], fijados))).toMatchObject({ ok: false, status: 404 });
    expect(fijados).toEqual([]);
  });
});
