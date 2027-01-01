/**
 * Puro · REQ-11192 (PO, 11-12-2026: «que lo ejecute apegándose a los términos y condiciones de cada proveedor y siempre
 * haciendo retención cuando aplique»). Decide qué hace Mila cuando el titular pide cambiar de fecha o cancelar, solo con la
 * política del proveedor (REQ-11181) y el estado real de la reserva y sus pagos. Sin reloj ni I/O propios.
 * REQ-11193: liberar una retención (sin cargo al cliente) sale solo con `dinero` encendido (AGENTE_DINERO_ON).
 * REQ-11213 (PO, 11-12-2026 00:05 CDMX; reemplaza el `reembolso_po` de REQ-11193): con cobro, Mila cancela y se le pide al
 * proveedor la devolución según sus términos; el reembolso sale después, desde el gestor, solo por lo que el proveedor devuelva.
 * Como Viator, GetYourGuide y Civitatis: una reserva aún sin confirmar (tarjeta retenida) se cancela sin cargo; una pagada
 * se reembolsa según lo que devuelva el proveedor; un cambio de fecha procede sin costo solo dentro del plazo gratis, sujeto a lugar.
 */
import type { CancellationPolicy } from "@/trips/lib/cancel-policy";
import { evaluarPolitica, inicioServicio, SEGUN_PROVEEDOR } from "./politica";

export type AccionGestion = "cambiar_fecha" | "cancelar";
export interface SolicitudGestion { id: string; ref: string; status: string; date: string; endDate: string | null; time: string; tripTitle: string; /** REQ-12341: zona del destino. */ zona?: string | null }
export interface PagoGestion { id: string; status: string; amountCentavos: number; paymentIntent: string | null; stripeSessionId: string }
/** Reserva hecha por API con el proveedor (tabla OctoBooking: Big Bus OCTO, Tangol). */
export interface ReservaApi { provider: string; status: string }

export interface EntradaGestion {
  accion: AccionGestion;
  solicitud: SolicitudGestion;
  pagos: PagoGestion[];
  politica: CancellationPolicy | null;
  /** REQ-12255: el proveedor sin API ya confirmó esta reserva. */
  confirmadaConProveedor?: boolean;
  reservaApi: ReservaApi | null;
  ahora: Date;
  nuevaFecha?: string;
  nuevaHora?: string;
  /** El cliente ya oyó que no hay reembolso y aun así quiere cancelar. */
  aceptaSinReembolso?: boolean;
  /** Mila ya ofreció la retención (cambio de fecha) y el cliente igual quiere cancelar. */
  retencionOfrecida?: boolean;
  /** REQ-11193: AGENTE_DINERO_ON (liberar retenciones). */
  dinero: boolean;
  /** REQ-11193: el PO aprobó este reembolso. */
  poAprobado?: boolean;
  /**
   * REQ-11351: de dónde salió `politica` (convenio > ficha > tour de catálogo) y, si el proveedor tiene convenio (o lo
   * acordado por escrito, o sus T&C) en su config, sus términos en texto: es lo que Mila le repite al cliente.
   */
  politicaFuente?: FuentePolitica;
  terminosConvenio?: { cancelacion: string; cambios: string } | null;
}

/** REQ-11350, REQ-11351: de dónde sale la política con que decide Mila. */
export type FuentePolitica = "convenio" | "ficha" | "tour";

export type PlanGestion =
  | { ok: true; tipo: "cambiar_fecha"; fecha: string; hora: string; endDate: string | null; confirmada: boolean; mensaje: string }
  | { ok: true; tipo: "cancelar"; reembolsoPct: number; liberar: PagoGestion[]; reembolsar: { pago: PagoGestion; centavos: number }[]; expirar: PagoGestion[]; confirmada: boolean; mensaje: string;
      /** REQ-11213: hubo cobro; se le pide al proveedor la devolución (pct de sus términos; 0 = sin devolución). Nada se reembolsa aquí. */
      devolucion?: { pct: number; /** REQ-11331: la política es una nota del proveedor: se pide el cálculo por escrito, sin porcentaje. */ segunProveedor?: true } }
  | { ok: false; code: "cerrada" | "sin_politica" | "proveedor_api" | "no_procede" | "invalido" | "retencion" | "needs_po"; motivo: string;
      /** REQ-11350, REQ-11351: la política (y los términos del convenio) para que Mila se los explique, aunque no ejecute. */
      cancelacionYCambios?: ReturnType<typeof evaluarPolitica>; terminosConvenio?: { cancelacion: string; cambios: string } }
  | { ok: false; code: "reembolso_po"; motivo: string; reembolsoPct: number; centavos: number };

const DIA = 86_400_000;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^\d{2}:\d{2}$/;
/** Estados de OctoBooking que ya no atan la reserva con el proveedor. */
const API_SUELTA = new Set(["REJECTED", "CANCELLED", "EXPIRED", "CONFIRM_FAILED"]);
/** REQ-11347: en Tangol, CONFIRM_FAILED = Tangol confirmó y falló solo nuestro cobro: la reserva sigue viva con él. */
export const apiSuelta = (r: ReservaApi) => API_SUELTA.has(r.status) && !(r.provider === "tangol" && r.status === "CONFIRM_FAILED");

const sumarDias = (date: string, dias: number) => new Date(Date.parse(`${date}T12:00:00Z`) + dias * DIA).toISOString().slice(0, 10);

// REQ-11192
export function decidirGestion(e: EntradaGestion): PlanGestion {
  const s = e.solicitud;
  if (s.status === "closed") return { ok: false, code: "cerrada", motivo: "Esta solicitud ya está cerrada." };
  // REQ-11835 (reemplaza en parte a REQ-11351): el texto del convenio se le repite al cliente solo si se decide con sus tramos;
  // si se decide con la ficha, se le dice el plazo que vio en ella (puede cerrar antes que el del operador).
  const conv = e.terminosConvenio ?? null;
  const evaluada = e.politica ? evaluarPolitica(e.politica, { date: s.date, time: s.time, zona: s.zona }, e.ahora) : null;
  const ev0 = evaluada && conv && e.politicaFuente === "convenio" ? { ...evaluada, politica: `${conv.cancelacion} Cambios: ${conv.cambios}` } : evaluada;
  const extra = { ...(ev0 && { cancelacionYCambios: ev0 }), ...(conv && (!ev0 || e.politicaFuente === "convenio") && { terminosConvenio: conv }) };
  // REQ-11350: la reserva hecha por API (Tangol, Big Bus) se revisa antes que la política: ya no cae en sin_politica. REQ-11347: CONFIRM_FAILED de Tangol cuenta como viva.
  if (e.reservaApi && !apiSuelta(e.reservaApi)) {
    return { ok: false, code: "proveedor_api", motivo: "Esta reserva está hecha en el sistema del operador; el cambio o la cancelación se hace con él y el equipo lo ejecuta.", ...extra };
  }
  if (!e.politica || !ev0) return { ok: false, code: "sin_politica", motivo: "La ficha no trae la política del proveedor; el equipo lo revisa.", ...extra };
  const ev = ev0;
  // REQ-11351: si el convenio trae términos pero los tramos con que se decide no son los suyos (salen de la ficha), al
  // cliente no se le promete un porcentaje: se le pide al proveedor lo que marquen sus términos.
  const pctDelConvenio = !conv || e.politicaFuente === "convenio";
  const confirmada = s.status === "paid";

  if (e.accion === "cambiar_fecha") {
    if (!ev.cambiar.procede) return { ok: false, code: "no_procede", motivo: ev.cambiar.motivo };
    const fecha = e.nuevaFecha ?? "";
    const hora = HORA.test(e.nuevaHora ?? "") ? e.nuevaHora! : s.time;
    if (!FECHA.test(fecha) || !Number.isFinite(inicioServicio(fecha, hora, s.zona))) return { ok: false, code: "invalido", motivo: "Falta la nueva fecha (AAAA-MM-DD)." };
    const t = inicioServicio(fecha, hora, s.zona); // REQ-12341
    if (t - e.ahora.getTime() < DIA) return { ok: false, code: "invalido", motivo: "La nueva fecha debe ser al menos 24 h a partir de hoy." };
    if (t - e.ahora.getTime() > 548 * DIA) return { ok: false, code: "invalido", motivo: "La nueva fecha está demasiado lejos (más de 18 meses)." };
    if (fecha === s.date && hora === s.time) return { ok: false, code: "invalido", motivo: "Es la misma fecha que ya tiene." };
    const delta = Math.round((Date.parse(`${fecha}T12:00:00Z`) - Date.parse(`${s.date}T12:00:00Z`)) / DIA);
    const endDate = s.endDate && FECHA.test(s.endDate) ? sumarDias(s.endDate, delta) : null;
    // REQ-11349 (reemplaza el texto de REQ-11192): la fecha nueva no queda hasta que el operador confirme lugar.
    const mensaje = `Tu cambio al ${fecha}${hora ? ` a las ${hora}` : ""} es sin costo: lo pedimos al operador y te confirmamos. Mientras tanto tu reserva sigue en la fecha original (${s.date}${s.time ? ` a las ${s.time}` : ""}); si no hubiera lugar en la nueva fecha, se queda en la original.`;
    return { ok: true, tipo: "cambiar_fecha", fecha, hora, endDate, confirmada, mensaje };
  }

  // Cancelar. REQ-11192: «siempre haciendo retención cuando aplique»: si los términos dan un cambio sin costo, primero se ofrece.
  if (ev.cambiar.procede && !e.retencionOfrecida) return { ok: false, code: "retencion", motivo: ev.retencion, ...extra }; // REQ-11351
  const liberar = e.pagos.filter((p) => p.status === "held" && p.paymentIntent);
  const pagados = e.pagos.filter((p) => p.status === "paid" && p.paymentIntent);
  const expirar = e.pagos.filter((p) => p.status === "pending");
  const pct = ev.cancelar.reembolsoPct;
  // REQ-11331: con nota del proveedor (depende de servicios y hotel), con cobro se confirma antes que solo se devuelve lo que el operador devuelva.
  if (pagados.length && ev.segunProveedor && !e.aceptaSinReembolso) {
    return { ok: false, code: "no_procede", motivo: `${SEGUN_PROVEEDOR.cancelar} Si aun así quiere cancelar, confirma que acepta que solo se le devuelve lo que el operador devuelva.` };
  }
  if (pagados.length && !ev.cancelar.procede && !e.aceptaSinReembolso) {
    return { ok: false, code: "no_procede", motivo: `${ev.cancelar.motivo} Si aun así quiere cancelar, confirma que acepta que no hay reembolso.`, ...extra }; // REQ-11351
  }
  // REQ-11213 (reemplaza en parte a REQ-11193): «no se devuelve dinero de reembolso hasta que el proveedor lo devuelva, y solo
  // lo que devuelva». Mila cancela según los términos y se le pide al proveedor la devolución; el reembolso al cliente sale
  // después, desde el gestor, por el monto que el proveedor regrese (decidirReembolso). `poAprobado` ya no adelanta nada.
  const reembolsar: { pago: PagoGestion; centavos: number }[] = [];
  const devolucion: { pct: number; segunProveedor?: true } | undefined = pagados.length
    ? (ev.segunProveedor ? { pct: 0, segunProveedor: true } : { pct: ev.cancelar.procede ? pct : 0 }) // REQ-11331
    : undefined;
  // REQ-12255: la retención no se suelta sola si el proveedor ya confirmó o la fecha ya pasó: la decide el equipo.
  if (liberar.length && !e.poAprobado && (e.confirmadaConProveedor || inicioServicio(s.date, s.time, s.zona) <= e.ahora.getTime())) {
    return { ok: false, code: "needs_po", motivo: "El operador ya la tenía confirmada o la fecha ya pasó; el equipo revisa la retención y te confirmamos." };
  }
  if (liberar.length && !e.dinero) {
    return { ok: false, code: "needs_po", motivo: "Procede, pero liberar la retención todavía lo autoriza el equipo." };
  }
  const partes = [
    "Tu reserva queda cancelada.",
    liberar.length ? "La retención de tu tarjeta se libera sin cargo (tu banco puede tardar unos días en reflejarlo)." : "",
    devolucion && devolucion.pct === 100 && pctDelConvenio
      ? "Como cancelas dentro del plazo sin cargo, te reembolsamos el total de lo que pagaste, en pesos, a tu mismo medio de pago, en cuanto el operador nos regrese el pago. Te avisamos por aquí." // REQ-11403 (PO, 13-12-2026, opción A)
      : "",
    devolucion && devolucion.pct > 0 && devolucion.pct < 100 && pctDelConvenio
      ? `Según los términos del operador, corresponde una devolución de hasta el ${devolucion.pct} %. Ya se la pedimos: el reembolso a tu mismo medio de pago sale en cuanto el operador la regrese, y por el monto que regrese. Te avisamos por aquí.`
      : "",
    devolucion && devolucion.pct > 0 && !pctDelConvenio
      ? "Ya le pedimos al operador la devolución que marquen sus términos de cancelación: el reembolso a tu mismo medio de pago sale en cuanto el operador la regrese, y por el monto que regrese. Te avisamos por aquí."
      : "", // REQ-11351
    devolucion?.segunProveedor ? "La devolución depende de los servicios y del hotel de tu reserva: ya le pedimos al operador el cálculo por escrito. El reembolso a tu mismo medio de pago sale en cuanto el operador la regrese, y por el monto que regrese. Te avisamos por aquí." : "", // REQ-11331
    devolucion && devolucion.pct === 0 && !devolucion.segunProveedor ? "Según los términos del operador, esta cancelación no tiene devolución." : "",
  ].filter(Boolean);
  return { ok: true, tipo: "cancelar", reembolsoPct: devolucion?.pct ?? 0, liberar, reembolsar, expirar, confirmada, mensaje: partes.join(" "), ...(devolucion && { devolucion }) };
}
