// Puro · REQ-11286: recordatorio con fecha por proveedor (columnas `recordarEl` y `recordarMotivo`, migración 0042).
// Método de Adri (fantastica-china.md §4 y «Decisiones del PO», 11 dic 2026): «recordar el martes 15 dic, solo si para
// entonces no han contestado». La fecha la fija el PO; Mila solo deja el borrador en la bandeja (nunca envía sola).
// Sin red, sin base, sin reloj: «hoy» entra por parámetro (INC-001).

export interface EstadoRecordatorio {
  /** Día (AAAA-MM-DD) en que toca el recordatorio; vacío = sin recordatorio con fecha (todo sigue como hoy). */
  recordarEl?: string | null;
  /** Nuestro último correo (ISO). */
  ultimoNuestro?: string;
  /** El último correo del proveedor (ISO). */
  ultimoSuyo?: string;
}

export type DecisionRecordatorio =
  /** No hay fecha: decide el seguimiento de 5 y 10 días hábiles, como hoy. */
  | { accion: "sin_fecha" }
  /** No le hemos escrito: no hay nada que recordar. */
  | { accion: "sin_hilo" }
  /** Hay fecha y todavía no llega: el recordatorio de 5/10 días espera a la fecha del PO. */
  | { accion: "esperar"; dias: number }
  /** Llegó la fecha y el último mensaje del hilo sigue siendo nuestro (anterior a la fecha): se arma el borrador. */
  | { accion: "toca" }
  /** El proveedor escribió después de nuestro último correo: el recordatorio se cancela solo. */
  | { accion: "cancelar"; motivo: "contestó" }
  /** Ya le escribimos en la fecha o después (el recordatorio ya salió o el PO escribió a mano): se da por cumplido. */
  | { accion: "cumplido" };

const DIA = 86_400_000;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const dia = (iso: string) => iso.slice(0, 10);
const ms = (iso: string) => Date.parse(iso.length === 10 ? `${iso}T00:00:00Z` : iso);

/** AAAA-MM-DD que existe en el calendario (rechaza «2026-02-30»). */
export function esFecha(s: string): boolean {
  if (!FECHA.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/**
 * REQ-11286: ¿qué toca hoy con el recordatorio con fecha? `hoy` y las fechas del estado vienen ya en el calendario del
 * proveedor (diario.ts usa `fechaLocal`). Vence si hoy >= recordarEl y el último mensaje del hilo sigue siendo nuestro;
 * se cancela solo, con motivo «contestó», si el proveedor escribió después de nuestro último correo.
 */
export function decidirRecordatorio(s: EstadoRecordatorio, hoy: string): DecisionRecordatorio {
  const el = s.recordarEl ? dia(s.recordarEl) : "";
  if (!el || !esFecha(el)) return { accion: "sin_fecha" };
  if (s.ultimoSuyo && (!s.ultimoNuestro || ms(s.ultimoSuyo) > ms(s.ultimoNuestro))) return { accion: "cancelar", motivo: "contestó" };
  if (!s.ultimoNuestro) return { accion: "sin_hilo" };
  if (dia(s.ultimoNuestro) >= el) return { accion: "cumplido" };
  if (dia(hoy) < el) return { accion: "esperar", dias: Math.round((ms(el) - ms(dia(hoy))) / DIA) };
  return { accion: "toca" };
}

export type Fijar = { ok: true; recordarEl: string | null; recordarMotivo: string } | { ok: false; error: string };

/**
 * REQ-11286: valida lo que fija el PO. Una fecha AAAA-MM-DD de hoy en adelante y un motivo corto; `null` quita el
 * recordatorio. El motivo es interno (para el PO): nunca va en el correo al proveedor.
 */
export function validarRecordatorio(d: { recordarEl: string | null; motivo?: string; hoy: string }): Fijar {
  const motivo = (d.motivo ?? "").trim().replace(/\s+/g, " ");
  if (motivo.length > 300) return { ok: false, error: "El motivo es muy largo (máximo 300 caracteres)." };
  if (d.recordarEl === null) return { ok: true, recordarEl: null, recordarMotivo: motivo || "quitado por el PO" };
  const el = d.recordarEl.trim();
  if (!esFecha(el)) return { ok: false, error: "La fecha debe ser AAAA-MM-DD." };
  if (el < dia(d.hoy)) return { ok: false, error: "La fecha ya pasó." };
  return { ok: true, recordarEl: el, recordarMotivo: motivo };
}

/** REQ-11286: el renglón que ve el PO al aprobar el borrador (va en el contexto del aviso, no en el correo). */
export function contextoRecordatorio(d: { recordarEl: string; motivo?: string; ultimoNuestro?: string }): string {
  const base = `• Recordatorio con fecha: ${dia(d.recordarEl)}${d.ultimoNuestro ? `, porque no han contestado nuestro correo del ${dia(d.ultimoNuestro)}` : ""}.`;
  return d.motivo?.trim() ? `${base} Motivo: ${d.motivo.trim()}` : base;
}

/** REQ-11286: el aviso al PO cuando el recordatorio se cancela solo porque el proveedor contestó (regla A6). */
export function textoCancelado(d: { proveedor: string; recordarEl: string }): string {
  return `${d.proveedor} contestó antes del recordatorio del ${dia(d.recordarEl)}: lo cancelé (motivo «contestó»). No le mando recordatorio; hay algo que contestar.`;
}
