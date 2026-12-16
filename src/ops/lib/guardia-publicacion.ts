/**
 * REQ-11232: guardia de la publicación diaria (guías, blog y redes). Lógica pura, sin red ni GitHub.
 *
 * Pedido del PO (11 dic 2026): «asegures que pase lo que pase se publica diario». La guardia corre en GitHub Actions
 * (no depende de una sesión de Claude ni del límite de la cuenta) y, para cada tipo de contenido, decide:
 *   - nada:      ya se publicó hoy (CDMX);
 *   - esperar:   hay una corrida en curso;
 *   - relanzar:  la última corrida de hoy falló en un paso que no es la entrada ni el validador (humo, pruebas, deploy…)
 *                y le quedan intentos: se relanza la misma corrida («Re-run failed jobs»), con las mismas guías o entrada;
 *   - reserva:   no hubo corrida, o falló la entrada o el validador, o se acabaron los intentos: se publica una pieza de
 *                la reserva de contenido (ya validada al guardarla y validada otra vez con la fecha de hoy);
 *   - alerta:    hoy ya se intentó demasiadas veces: se avisa en el issue y no se insiste.
 * El blindaje no cambia: cada pieza pasa por el mismo workflow (validador, suite, tsc, build, humo, deploy).
 */

export type TipoContenido = "blog" | "guias";

export interface CorridaHoy {
  id: number;
  /** run_attempt de GitHub (1 = primera vez). */
  intento: number;
  /** Nombre del primer paso que falló («Prueba de humo…», «Validar y agregar…»). */
  paso: string | null;
}

export interface EstadoTipo {
  publicadoHoy: boolean;
  enCurso: boolean;
  /** Última corrida de hoy que terminó en falla (null si no hubo o si la última no falló). */
  fallida: CorridaHoy | null;
  /** Corridas de hoy (todas, cualquier resultado). */
  corridasHoy: number;
}

export type AccionTipo =
  | { accion: "nada" | "esperar" | "reserva" | "alerta"; motivo: string }
  | { accion: "relanzar"; motivo: string; runId: number };

/** Intentos máximos de una misma corrida (el primero + 2 relanzamientos). */
export const MAX_INTENTOS = 3;
/** Corridas máximas al día por tipo antes de solo avisar (evita un ciclo si algo está roto de verdad). */
export const MAX_CORRIDAS_DIA = 6;

/** Pasos cuya falla NO se arregla relanzando: la entrada o el validador rechazaron el contenido. */
const PASO_DE_CONTENIDO = /^(Leer la entrada|Leer las guías|Validar y agregar|Imágenes del blog|Láminas de Instagram)/i;

// REQ-11232
export function esFallaDeContenido(paso: string | null): boolean {
  return paso !== null && PASO_DE_CONTENIDO.test(paso.trim());
}

// REQ-11232
export function decidirTipo(tipo: TipoContenido, e: EstadoTipo): AccionTipo {
  const nombre = tipo === "blog" ? "la entrada del blog" : "las guías";
  if (e.publicadoHoy) return { accion: "nada", motivo: `${nombre} de hoy ya están publicadas` };
  if (e.enCurso) return { accion: "esperar", motivo: `hay una corrida de ${nombre} en curso` };
  if (e.corridasHoy >= MAX_CORRIDAS_DIA) return { accion: "alerta", motivo: `${nombre}: ${e.corridasHoy} corridas hoy sin publicar; no se insiste más` };
  if (e.fallida && !esFallaDeContenido(e.fallida.paso) && e.fallida.intento < MAX_INTENTOS) {
    return { accion: "relanzar", runId: e.fallida.id, motivo: `${nombre}: la corrida ${e.fallida.id} falló en «${e.fallida.paso ?? "paso desconocido"}» (intento ${e.fallida.intento} de ${MAX_INTENTOS}); se relanza igual` };
  }
  if (e.fallida) return { accion: "reserva", motivo: `${nombre}: la corrida ${e.fallida.id} falló en «${e.fallida.paso ?? "paso desconocido"}» y no se arregla relanzando; se publica de la reserva` };
  return { accion: "reserva", motivo: `${nombre}: no hubo corrida hoy (la tarea programada no corrió o no llegó al workflow); se publica de la reserva` };
}

export interface EstadoRedes {
  /** Ruta de la entrada del blog publicada hoy, o null. */
  rutaBlogHoy: string | null;
  /** ¿Ya hubo hoy una corrida de «Redes del día» (cualquier resultado)? */
  corridaHoy: boolean;
  blogEnCurso: boolean;
}

// REQ-11232: si el blog salió pero las redes no se lanzaron (el paso del blog es continue-on-error), la guardia las lanza.
export function decidirRedes(e: EstadoRedes): { accion: "nada" | "lanzar"; motivo: string } {
  if (!e.rutaBlogHoy) return { accion: "nada", motivo: "no hay entrada del blog de hoy todavía" };
  if (e.blogEnCurso) return { accion: "nada", motivo: "la corrida del blog sigue y ella lanza las redes" };
  if (e.corridaHoy) return { accion: "nada", motivo: "las redes de hoy ya corrieron" };
  return { accion: "lanzar", motivo: `el blog de hoy (${e.rutaBlogHoy}) salió pero las redes no se lanzaron` };
}

/** Hora CDMX desde la que la guardia puede actuar sola: antes, la tarea del día todavía puede publicar. */
export const HORA_INICIO_GUARDIA = 18;

/**
 * REQ-11400 (13 dic 2026): GitHub entrega a veces los turnos programados con horas de retraso. El turno de 22:30 del
 * 12 dic llegó a las 7:45 del 13, vio «no hubo corrida hoy» y publicó de la reserva antes de que corriera la tarea del
 * día (que ya no pudo publicar sus 5 guías ni su entrada). Un turno programado solo actúa de 18:00 a 23:59 CDMX; fuera
 * de ese horario no hace nada. Lanzada a mano (workflow_dispatch), actúa a cualquier hora.
 */
// REQ-11400
export function enVentanaGuardia(now: Date, manual: boolean): { actua: boolean; motivo: string } {
  if (manual) return { actua: true, motivo: "lanzada a mano" };
  const hora = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "America/Mexico_City", hour: "2-digit", hourCycle: "h23" }).format(now));
  if (hora >= HORA_INICIO_GUARDIA) return { actua: true, motivo: `turno de las ${hora} h (CDMX)` };
  return { actua: false, motivo: `turno programado que llegó fuera de su horario (${hora} h CDMX; actúa de ${HORA_INICIO_GUARDIA}:00 a 23:59): la tarea del día todavía puede publicar, no se hace nada` };
}

/** Fecha de la Ciudad de México (AAAA-MM-DD) y el inicio de ese día en UTC (ISO), para filtrar corridas «de hoy». */
// REQ-11232
export function diaCdmx(now: Date): { hoy: string; desdeUtc: string } {
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  // CDMX no tiene horario de verano desde 2022: UTC-6 todo el año.
  const desde = new Date(`${hoy}T06:00:00Z`);
  return { hoy, desdeUtc: desde.toISOString() };
}

/** Fecha con la que se valida una pieza al GUARDARLA en la reserva: el día siguiente, que aún no tiene nada publicado. */
// REQ-11232
export function fechaParaReserva(hoy: string): string {
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

type ConFecha = { publishedAt?: string; updatedAt?: string; [k: string]: unknown };

/** Pieza de la reserva lista para hoy: misma entrada, con la fecha de publicación de hoy y sin updatedAt. */
// REQ-11232
export function conFechaDeHoy<T extends ConFecha>(pieza: T, hoy: string): T {
  const copia = { ...pieza, publishedAt: hoy } as T;
  delete copia.updatedAt;
  return copia;
}

/** Orden de uso de la reserva: la más antigua primero (por nombre de archivo, que empieza con la fecha en que se guardó). */
// REQ-11232
export function ordenReserva(nombres: string[]): string[] {
  return nombres.filter((n) => n.endsWith(".json")).sort();
}

/** Turno en que se avisa si la reserva está baja (una vez al día, en el último turno). */
export const RESERVA_MINIMA = 3;

// REQ-11232
export function avisoReserva(cuenta: Record<TipoContenido, number>): string | null {
  const bajas = (Object.keys(cuenta) as TipoContenido[]).filter((t) => cuenta[t] < RESERVA_MINIMA);
  if (!bajas.length) return null;
  return `Reserva baja: ${bajas.map((t) => `${t === "blog" ? "blog" : "guías"} ${cuenta[t]}`).join(", ")} (mínimo ${RESERVA_MINIMA}). Los agentes diarios guardan una pieza extra al día hasta llenarla.`;
}
