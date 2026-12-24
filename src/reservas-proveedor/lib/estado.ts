// Puro · REQ-11257 (plan REQ-11153, gate A firmado): estados de una solicitud de reserva al proveedor.
// Confirmar exige número de confirmación del proveedor, nombre de quien confirma y fecha, hora y personas iguales a la
// solicitud; si algo no cuadra, la solicitud queda en 'revision' (nunca 'confirmada'). Aquí no se cobra nada.

export const ESTADOS = ["pendiente_aprobacion", "enviada", "recordada", "confirmada", "rechazada", "vencida", "revision"] as const;
export type EstadoSolicitud = (typeof ESTADOS)[number];
export const FINALES: readonly EstadoSolicitud[] = ["confirmada", "rechazada", "vencida"];

// REQ-11257: transiciones válidas (lo que no está aquí, no pasa).
export const TRANSICIONES: Record<EstadoSolicitud, readonly EstadoSolicitud[]> = {
  pendiente_aprobacion: ["enviada", "vencida"],
  enviada: ["recordada", "confirmada", "rechazada", "vencida", "revision"],
  recordada: ["recordada", "confirmada", "rechazada", "vencida", "revision"],
  // en revisión decide una persona (validación humana registrada) o vence
  revision: ["confirmada", "rechazada", "vencida", "revision"],
  confirmada: [],
  rechazada: [],
  vencida: [],
};

// REQ-11257
export const puedeTransitar = (de: EstadoSolicitud, a: EstadoSolicitud) => TRANSICIONES[de]?.includes(a) ?? false;

export interface Pedido { fecha: string; hora?: string | null; personas: number; puntoEncuentro?: string | null }
export interface Confirmacion {
  numeroConfirmacion: string;
  confirmadoPor: string;
  fecha: string;
  hora?: string | null;
  personas: number;
  puntoEncuentro?: string | null;
}
export type MotivoRevision = "sin_numero" | "sin_nombre" | "fecha" | "hora" | "personas" | "punto" | "nota" | "precio" | "cancelacion"; // REQ-11375: nota, precio · REQ-11871: cancelacion

const hhmm = (h?: string | null) => {
  const m = (h ?? "").trim().match(/^(\d{1,2}):(\d{2})/);
  return m ? `${m[1].padStart(2, "0")}:${m[2]}` : "";
};
const texto = (s?: string | null) => (s ?? "").trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ");

/** REQ-11257: ¿la confirmación del proveedor cuadra con lo pedido? Devuelve los motivos que la mandan a revisión. */
export function motivosRevision(pedido: Pedido, c: Confirmacion): MotivoRevision[] {
  const m: MotivoRevision[] = [];
  if (!c.numeroConfirmacion?.trim()) m.push("sin_numero");
  if (!c.confirmadoPor?.trim()) m.push("sin_nombre");
  if ((c.fecha ?? "").trim() !== pedido.fecha.trim()) m.push("fecha");
  if (hhmm(pedido.hora) && hhmm(c.hora) !== hhmm(pedido.hora)) m.push("hora");
  if (!Number.isInteger(c.personas) || c.personas !== pedido.personas) m.push("personas");
  if (texto(pedido.puntoEncuentro) && texto(c.puntoEncuentro) && texto(c.puntoEncuentro) !== texto(pedido.puntoEncuentro)) m.push("punto");
  return m;
}

// REQ-11375
// REQ-11871: un importe de cancelación por reserva se le dice al viajero antes de confirmarle: siempre va a revisión.
export interface Extra { nota?: string; precioSeMantiene?: boolean; cancelacion?: string }
export function motivosExtra(e: Extra): MotivoRevision[] {
  return [...((e.nota ?? "").trim() ? ["nota" as const] : []), ...(e.precioSeMantiene ? [] : ["precio" as const]),
    ...(e.cancelacion ? ["cancelacion" as const] : [])];
}

// REQ-12390: con estos motivos lo confirmado sigue siendo lo pedido (el punto ya es el del operador); con otra fecha, hora o personas, no.
const CERRABLES: readonly string[] = ["punto", "nota", "precio", "cancelacion"] satisfies MotivoRevision[];
export const motivosCierran = (m: readonly string[] = []) => m.length > 0 && m.every((x) => CERRABLES.includes(x));
/** REQ-12390: ¿cobrarla desde el panel (OK del PO) la confirma? Solo si el operador ya dio su número por el enlace y nada pedido cambió. */
export const seCierraAlCobrar = (s: { estado: EstadoSolicitud; confirmacionProveedor: string | null; detalle: { motivos?: string[]; cambioDeFecha?: unknown; rechazoPorCorreo?: boolean; canceladaPorCliente?: string; reemplazadaPorCambio?: string } }) =>
  s.estado === "revision" && !!s.confirmacionProveedor?.trim() && motivosCierran(s.detalle.motivos)
  && !s.detalle.cambioDeFecha && !s.detalle.rechazoPorCorreo && !s.detalle.canceladaPorCliente && !s.detalle.reemplazadaPorCambio;

export type Resultado =
  | { ok: true; estado: EstadoSolicitud; motivos: MotivoRevision[] }
  | { ok: false; motivo: "transicion_invalida" };

/**
 * REQ-11257: el proveedor pulsa «Confirmo»: 'confirmada' solo si todo cuadra; si no, 'revision' con sus motivos.
 * REQ-11375: con `extra` (la página del proveedor siempre lo pasa), una nota no vacía o sin la casilla «el precio se
 * mantiene» también la mandan a 'revision': el gate C no cobra solo y el PO revisa con el viajero.
 */
export function confirmar(actual: EstadoSolicitud, pedido: Pedido, c: Confirmacion, extra?: Extra): Resultado {
  const motivos = [...motivosRevision(pedido, c), ...(extra ? motivosExtra(extra) : [])];
  const estado: EstadoSolicitud = motivos.length ? "revision" : "confirmada";
  return puedeTransitar(actual, estado) ? { ok: true, estado, motivos } : { ok: false, motivo: "transicion_invalida" };
}

/** REQ-11257: cualquier otro evento (aprobar y enviar, recordar, rechazar, vencer, revisar). */
export function transitar(actual: EstadoSolicitud, a: Exclude<EstadoSolicitud, "confirmada">): Resultado {
  return puedeTransitar(actual, a) ? { ok: true, estado: a, motivos: [] } : { ok: false, motivo: "transicion_invalida" };
}
