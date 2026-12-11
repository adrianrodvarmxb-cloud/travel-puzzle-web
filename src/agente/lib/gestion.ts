/**
 * Puro · REQ-11192 (PO, 11-12-2026: «que lo ejecute apegándose a los términos y condiciones de cada proveedor y siempre
 * haciendo retención cuando aplique»). Decide qué hace Mila cuando el titular pide cambiar de fecha o cancelar, solo con la
 * política del proveedor (REQ-11181) y el estado real de la reserva y sus pagos. Sin reloj ni I/O propios.
 * REQ-11193: liberar una retención (sin cargo al cliente) sale solo con `dinero` encendido (AGENTE_DINERO_ON). Un reembolso
 * nunca sale solo (PO, 10-12-2026 18:45 CDMX: «excepto reembolso, eso me pide OK primero»): sin `poAprobado` regresa
 * `reembolso_po` con el monto, y Mila le pide el OK al PO.
 * Como Viator, GetYourGuide y Civitatis: una reserva aún sin confirmar (tarjeta retenida) se cancela sin cargo; una pagada
 * devuelve el % de la política; un cambio de fecha procede sin costo solo dentro del plazo gratis, sujeto a lugar.
 */
import type { CancellationPolicy } from "@/trips/lib/cancel-policy";
import { evaluarPolitica } from "./politica";

export type AccionGestion = "cambiar_fecha" | "cancelar";
export interface SolicitudGestion { id: string; ref: string; status: string; date: string; endDate: string | null; time: string; tripTitle: string }
export interface PagoGestion { id: string; status: string; amountCentavos: number; paymentIntent: string | null; stripeSessionId: string }
/** Reserva hecha por API con el proveedor (tabla OctoBooking: Big Bus OCTO, Tangol). */
export interface ReservaApi { provider: string; status: string }

export interface EntradaGestion {
  accion: AccionGestion;
  solicitud: SolicitudGestion;
  pagos: PagoGestion[];
  politica: CancellationPolicy | null;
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
}

export type PlanGestion =
  | { ok: true; tipo: "cambiar_fecha"; fecha: string; hora: string; endDate: string | null; confirmada: boolean; mensaje: string }
  | { ok: true; tipo: "cancelar"; reembolsoPct: number; liberar: PagoGestion[]; reembolsar: { pago: PagoGestion; centavos: number }[]; expirar: PagoGestion[]; confirmada: boolean; mensaje: string }
  | { ok: false; code: "cerrada" | "sin_politica" | "proveedor_api" | "no_procede" | "invalido" | "retencion" | "needs_po"; motivo: string }
  | { ok: false; code: "reembolso_po"; motivo: string; reembolsoPct: number; centavos: number };

const DIA = 86_400_000;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^\d{2}:\d{2}$/;
/** Estados de OctoBooking que ya no atan la reserva con el proveedor. */
const API_SUELTA = new Set(["REJECTED", "CANCELLED", "EXPIRED", "CONFIRM_FAILED"]);

const salida = (date: string, time: string) => Date.parse(`${date}T${HORA.test(time) ? time : "00:00"}:00-06:00`);
const sumarDias = (date: string, dias: number) => new Date(Date.parse(`${date}T12:00:00Z`) + dias * DIA).toISOString().slice(0, 10);

// REQ-11192
export function decidirGestion(e: EntradaGestion): PlanGestion {
  const s = e.solicitud;
  if (s.status === "closed") return { ok: false, code: "cerrada", motivo: "Esta solicitud ya está cerrada." };
  if (!e.politica) return { ok: false, code: "sin_politica", motivo: "La ficha no trae la política del proveedor; el equipo lo revisa." };
  if (e.reservaApi && !API_SUELTA.has(e.reservaApi.status)) {
    return { ok: false, code: "proveedor_api", motivo: "Esta reserva está hecha en el sistema del operador; el cambio o la cancelación se hace con él y el equipo lo ejecuta." };
  }
  const ev = evaluarPolitica(e.politica, { date: s.date, time: s.time }, e.ahora);
  const confirmada = s.status === "paid";

  if (e.accion === "cambiar_fecha") {
    if (!ev.cambiar.procede) return { ok: false, code: "no_procede", motivo: ev.cambiar.motivo };
    const fecha = e.nuevaFecha ?? "";
    const hora = HORA.test(e.nuevaHora ?? "") ? e.nuevaHora! : s.time;
    if (!FECHA.test(fecha) || !Number.isFinite(salida(fecha, hora))) return { ok: false, code: "invalido", motivo: "Falta la nueva fecha (AAAA-MM-DD)." };
    const t = salida(fecha, hora);
    if (t - e.ahora.getTime() < DIA) return { ok: false, code: "invalido", motivo: "La nueva fecha debe ser al menos 24 h a partir de hoy." };
    if (t - e.ahora.getTime() > 548 * DIA) return { ok: false, code: "invalido", motivo: "La nueva fecha está demasiado lejos (más de 18 meses)." };
    if (fecha === s.date && hora === s.time) return { ok: false, code: "invalido", motivo: "Es la misma fecha que ya tiene." };
    const delta = Math.round((Date.parse(`${fecha}T12:00:00Z`) - Date.parse(`${s.date}T12:00:00Z`)) / DIA);
    const endDate = s.endDate && FECHA.test(s.endDate) ? sumarDias(s.endDate, delta) : null;
    const mensaje = confirmada
      ? `Tu reserva cambia al ${fecha}${hora ? ` a las ${hora}` : ""}, sin costo. Se lo pedimos al operador y te confirmamos el lugar por aquí; si no hubiera lugar, te ofrecemos otra fecha o la cancelación sin cargo.`
      : `Listo: tu solicitud queda para el ${fecha}${hora ? ` a las ${hora}` : ""}, sin costo. Confirmamos el lugar con el operador en esa fecha.`;
    return { ok: true, tipo: "cambiar_fecha", fecha, hora, endDate, confirmada, mensaje };
  }

  // Cancelar. REQ-11192: «siempre haciendo retención cuando aplique»: si los términos dan un cambio sin costo, primero se ofrece.
  if (ev.cambiar.procede && !e.retencionOfrecida) return { ok: false, code: "retencion", motivo: ev.retencion };
  const liberar = e.pagos.filter((p) => p.status === "held" && p.paymentIntent);
  const pagados = e.pagos.filter((p) => p.status === "paid" && p.paymentIntent);
  const expirar = e.pagos.filter((p) => p.status === "pending");
  const pct = ev.cancelar.reembolsoPct;
  if (pagados.length && !ev.cancelar.procede && !e.aceptaSinReembolso) {
    return { ok: false, code: "no_procede", motivo: `${ev.cancelar.motivo} Si aun así quiere cancelar, confirma que acepta que no hay reembolso.` };
  }
  const reembolsar = pagados.map((pago) => ({ pago, centavos: Math.floor((pago.amountCentavos * pct) / 100) })).filter((r) => r.centavos > 0);
  const total = reembolsar.reduce((a, r) => a + r.centavos, 0);
  if (total && !e.poAprobado) {
    return { ok: false, code: "reembolso_po", reembolsoPct: pct, centavos: total, motivo: `Procede un reembolso del ${pct} % ($${(total / 100).toFixed(2)} MXN); antes de hacerlo lo aprueba el equipo.` };
  }
  if ((liberar.length || reembolsar.length) && !e.dinero) {
    return { ok: false, code: "needs_po", motivo: "Procede, pero liberar la retención todavía lo autoriza el equipo." };
  }
  const partes = [
    "Tu reserva queda cancelada.",
    liberar.length ? "La retención de tu tarjeta se libera sin cargo (tu banco puede tardar unos días en reflejarlo)." : "",
    total ? `Te devolvemos el ${pct} % ($${(total / 100).toFixed(2)} MXN) al mismo medio de pago; tu banco puede tardar de 5 a 10 días hábiles en reflejarlo.` : "",
    pagados.length && !total ? "Según la política del proveedor, esta cancelación no tiene reembolso." : "",
  ].filter(Boolean);
  return { ok: true, tipo: "cancelar", reembolsoPct: pagados.length ? pct : 100, liberar, reembolsar, expirar, confirmada, mensaje: partes.join(" ") };
}
