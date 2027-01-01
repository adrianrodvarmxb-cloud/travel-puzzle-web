import { idiomaCompra } from "@/i18n/lib/locales"; // REQ-11537
import { contactoProveedor, PUENTE_PROVEEDOR_ON } from "@/agente/lib/puente-proveedor"; // REQ-11789
/**
 * REQ-11356 · REQ-11359 (frente #1206): correos automáticos de las reservas que viven en `TripRequest` (Tangol y Big
 * Bus por API, y los viajes bajo solicitud): recordatorio 48 h y de la mañana del tour (solo reservas confirmadas con
 * el operador: `OctoBooking` CONFIRMED) y correo post-tour (todo viaje pagado con fecha pasada). Lo llama el mismo
 * cron de 5 minutos que los de FREETOUR (`/api/cron/booking-emails`), sin variable nueva. Cada correo sale una sola
 * vez (marca en la tabla de marcas de correos, kind `viaje_…`) y solo dentro de su ventana.
 * Raíz del dominio: orquesta; todo el I/O entra por parámetro (`deps.ts` arma el real).
 */
import type { AutoEmail } from "@/booking/lib/schedule";
import { correosDeViaje } from "./lib/agenda";
import { calendarioDeViaje } from "./lib/calendario";
import { correoRecordatorio } from "./lib/correo-recordatorio";
import { correoResenaViaje } from "./lib/correo-resena";
import type { DetalleTour } from "./lib/detalle";
import { recogidaDelVoucher } from "@/tangol/lib/voucher";
import { avisoMilaViaje, kindMila } from "./lib/aviso-mila";
import type { CuerpoAvisoMila } from "@/reservas-proveedor/lib/aviso-cliente";
import { avisoCanceladaPorOperador, KIND_CANCELADA_OPERADOR, requiereCandado, reservaCancelada, solicitudVigente, type EstadoOperador } from "./lib/candado-operador";

/** Interruptores en código (el Worker está en el tope de 128 variables; REQ-11356). */
// REQ-11356
export const RECORDATORIOS_VIAJE_ON = true;

/** REQ-11418 (INC-036): consultar en vivo al operador antes de cada recordatorio. Interruptor en código (tope de 128 variables). */
// REQ-11418
export const CANDADO_OPERADOR_ON = true;

const MAX_ENVIOS = 20;

export interface ViajeCandidato {
  id: string;
  ref: string;
  /** Tour (Tangol) o Trip (Big Bus, bajo solicitud) de la solicitud. */
  tripId: string;
  tripTitle: string;
  optionName: string | null;
  /** AAAA-MM-DD */
  date: string;
  endDate: string | null;
  time: string;
  hotel: string;
  firstName: string;
  lastName: string;
  email: string;
  language: string;
  consent: boolean;
  /** REQ-11416: teléfono del viajero (para el aviso a Mila); opcional. */
  phone?: string;
  /** REQ-11419: estado de la TripRequest (paid, confirmed…); cancelada o reembolsada no lleva correos. */
  status?: string;
  /** Reserva con el operador (OctoBooking), si la hay. `uuid` = la fila (en Big Bus, el uuid OCTO). */
  reserva: { provider: string; status: string; supplierReference: string | null; uuid?: string } | null;
  /** REQ-11789: solicitud bajo pedido ya confirmada por el operador (ReservaSolicitud), si la hay. */
  solicitud?: { proveedorId: string; proveedor: string | null; confirmacion: string | null; zona: string | null; /** REQ-11872 */ emergencia?: { telefono: string } } | null;
}

export interface ContextoViaje {
  detalle: DetalleTour | null;
  zona: string | null;
  /** Nombre del operador si el proveedor no tiene ficha de asistencia (Big Bus). */
  operador?: string | null;
}

export interface TripEmailDeps {
  now: Date;
  /** EMAILS_ENABLED y RECORDATORIOS_VIAJE_ON. */
  remindersEnabled: boolean;
  /** REVIEW_EMAILS_ENABLED (la misma bandera que la reseña de FREETOUR). */
  reviewsEnabled: boolean;
  logoUrl: string;
  /** REQ-11405: enlaces firmados (1..5 estrellas) a la página de reseña del viaje; sin ellos o si falla, WhatsApp como hoy. */
  reviewUrls?(ref: string): Promise<string[] | null>;
  /** REQ-12495: enlace del itinerario para los recordatorios; opcional. */
  itinerarioUrl?(ref: string): Promise<string | null>;
  whatsapp?: string;
  organizerEmail?: string;
  /** Solicitudes pagadas con fecha (o fecha fin) entre dos días AAAA-MM-DD. */
  listCandidates(desde: string, hasta: string): Promise<ViajeCandidato[]>;
  contexto(v: ViajeCandidato): Promise<ContextoViaje | null>;
  sentKinds(refs: string[]): Promise<Set<string>>;
  markSent(ref: string, kind: string): Promise<void>;
  /** REQ-12520: aviso en el teléfono junto al recordatorio; nunca lanza. */
  push?(email: string): Promise<void>;
  send(m: { to: string; subject: string; html: string; text: string; attachments?: { filename: string; content: string; contentType?: string }[] }): Promise<unknown>;
  /**
   * REQ-11416: aviso a Mila (POST /api/avisos/reserva) junto al correo. Opcional: sin él (AVISOS_MILA_POSTCOMPRA_ON en
   * false) nada cambia. Nunca debe lanzar; lo que responda Mila no cambia el correo.
   */
  avisarMila?(c: CuerpoAvisoMila): Promise<unknown>;
  /** REQ-11789: solo para pruebas; sin él manda PUENTE_PROVEEDOR_ON. */
  puenteOn?: boolean;
  /** REQ-11418: estado en vivo con el operador (Tangol por su número OX; Big Bus por el uuid OCTO). Sin esto no hay candado. */
  estadoOperador?(v: ViajeCandidato): Promise<EstadoOperador>;
  /** REQ-11418: OctoBooking CONFIRMED → CANCELLED (sin mover dinero ni tocar la solicitud). true si cambió. */
  marcarCancelada?(v: ViajeCandidato): Promise<boolean>;
  /** REQ-11418: aviso interno al PO (correo y WhatsApp). */
  avisarPO?(m: { subject: string; text: string }): Promise<unknown>;
  adminUrl?: string;
}

const dia = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const KIND = (k: AutoEmail) => `viaje_${k}`;
const idiomaCorreo = (l: string) => idiomaCompra(l); // REQ-11539

/** Reserva confirmada con el operador por API (recordatorios). */
// REQ-11356
export function confirmadaConOperador(v: Pick<ViajeCandidato, "reserva">): boolean {
  return v.reserva?.status === "CONFIRMED";
}

/**
 * REQ-11789: bajo solicitud confirmada y pagada: solo «la mañana del viaje» (antes ya van los de 30, 7 y 2 días). Sin hora
 * se toma las 9:00 locales, así sale a las 7:00 del primer día.
 */
function mananaDelViaje(v: ViajeCandidato, zona: string | null, now: Date): AutoEmail[] {
  if (!v.solicitud || v.status !== "paid" || confirmadaConOperador(v)) return [];
  return correosDeViaje({ fecha: v.date, hora: v.time || "09:00", zona: zona ?? v.solicitud.zona, duracionMin: null, recordatorios: true }, now)
    .filter((k) => k === "dayOf");
}

// REQ-11356 REQ-11359
export async function runTripEmails(d: TripEmailDeps) {
  const summary = { checked: 0, sent: 0, failed: 0, skipped: 0, mila: 0, frenados: 0, sinVerificar: 0 };
  if (!d.remindersEnabled && !d.reviewsEnabled) return summary;
  const t = d.now.getTime();
  const cands = await d.listCandidates(dia(t - 4 * 86_400_000), dia(t + 3 * 86_400_000));
  const sent = await d.sentKinds(cands.map((c) => c.ref));
  for (const v of cands) {
    if (summary.sent + summary.failed >= MAX_ENVIOS) break;
    summary.checked++;
    // REQ-11419: solicitud cancelada/reembolsada o reserva cancelada con el operador: ni recordatorio ni reseña.
    if (!solicitudVigente(v.status) || reservaCancelada(v.reserva)) { summary.skipped++; continue; }
    const ctx = await d.contexto(v).catch(() => null);
    const toca = [...correosDeViaje({
      fecha: v.date, fechaFin: v.endDate, hora: v.time || null, zona: ctx?.zona ?? null,
      duracionMin: ctx?.detalle?.duracionMin ?? null, recordatorios: confirmadaConOperador(v),
    }, d.now), ...mananaDelViaje(v, ctx?.zona ?? null, d.now)];
    const due = toca.filter((k) => !sent.has(`${v.ref}|${KIND(k)}`));
    // REQ-11418 (INC-036): antes de un recordatorio, ¿el operador todavía tiene la reserva?
    // REQ-11416: el aviso a Mila del recordatorio pasa por el mismo candado aunque el correo ya haya salido.
    const pendMila = d.avisarMila ? toca.filter((k) => !sent.has(`${v.ref}|${kindMila(k)}`)) : [];
    if ([...due, ...pendMila].some((k) => k !== "review") && d.remindersEnabled && (await candado(v, d, sent, summary)) === "frenar") continue;
    for (const kind of due) {
      if (kind === "review" ? !d.reviewsEnabled || v.consent === false : !d.remindersEnabled) { summary.skipped++; continue; }
      try {
        const resenaUrls = kind === "review" && d.reviewUrls ? await d.reviewUrls(v.ref).catch(() => null) : null; // REQ-11405
        const itinerario = kind !== "review" && d.itinerarioUrl ? await d.itinerarioUrl(v.ref).catch(() => null) : null; // REQ-12495
        await d.send({ to: v.email, ...armar(kind, v, ctx, d, resenaUrls, itinerario) });
        await d.markSent(v.ref, KIND(kind));
        summary.sent++;
        if (kind !== "review") await d.push?.(v.email); // REQ-12520
      } catch (e) {
        summary.failed++;
        console.error(`[correos de viaje] ${v.ref} ${kind}:`, (e as Error).message);
      }
    }
    if (d.avisarMila) summary.mila += await avisarMilaViaje(v, toca, sent, ctx, d);
  }
  return summary;
}

/**
 * REQ-11416: el mismo recordatorio, mañana del tour o reseña, ahora también por WhatsApp con Mila. Mismas banderas y
 * consentimiento que el correo; marca propia `mila_<estado>` puesta ANTES de llamar (un cron repetido no repite folio +
 * estado). Si Mila no lo manda (enviado:false, fuera de ventana, plantilla sin aprobar), no se reintenta: el correo es el respaldo.
 */
// REQ-11416
async function avisarMilaViaje(v: ViajeCandidato, toca: AutoEmail[], sent: Set<string>, ctx: ContextoViaje | null, d: TripEmailDeps): Promise<number> {
  let n = 0;
  for (const kind of toca) {
    if (kind === "review" ? !d.reviewsEnabled || v.consent === false : !d.remindersEnabled) continue;
    if (sent.has(`${v.ref}|${kindMila(kind)}`)) continue;
    const det = ctx?.detalle ?? null;
    const cuerpo = avisoMilaViaje(kind, {
      ref: v.ref, telefono: v.phone ?? "", idioma: idiomaCompra(v.language) /* REQ-11541 */, nombre: v.firstName, viaje: v.tripTitle, fecha: v.date, hora: v.time || null,
      puntoEncuentro: recogidaDelVoucher(null, v.hotel, v.optionName, det?.recogida ?? null) ?? det?.puntoEncuentro ?? null,
    });
    if (!cuerpo) continue;
    try {
      await d.markSent(v.ref, kindMila(kind));
      sent.add(`${v.ref}|${kindMila(kind)}`);
      n++;
      await d.avisarMila!(cuerpo);
    } catch (e) {
      console.error(`[aviso a Mila] ${v.ref} ${kind}:`, (e as Error).message);
    }
  }
  return n;
}

/**
 * Consulta en vivo al operador. Cancelada → no se manda, la fila queda CANCELLED y el PO recibe un aviso (una vez).
 * Falla o respuesta que no se entiende → el recordatorio sale igual (perder un recordatorio de un tour real es peor
 * que el riesgo, que además ya cubre la vigilancia diaria) y queda en el log como «sin verificar».
 */
// REQ-11418
async function candado(v: ViajeCandidato, d: TripEmailDeps, sent: Set<string>, summary: { frenados: number; sinVerificar: number }): Promise<"enviar" | "frenar"> {
  if (!CANDADO_OPERADOR_ON || !d.estadoOperador || !requiereCandado(v)) return "enviar";
  let estado: EstadoOperador;
  try {
    estado = await d.estadoOperador(v);
  } catch (e) {
    summary.sinVerificar++;
    console.warn(`[correos de viaje] ${v.ref}: no se pudo consultar al operador; el recordatorio sale sin verificar:`, (e as Error).message);
    return "enviar";
  }
  if (estado === "unknown") {
    summary.sinVerificar++;
    console.warn(`[correos de viaje] ${v.ref}: el operador no dio un estado claro; el recordatorio sale sin verificar.`);
    return "enviar";
  }
  if (estado !== "canceled") return "enviar";
  summary.frenados++;
  console.warn(`[correos de viaje] ${v.ref}: el operador la marca CANCELADA; recordatorio frenado.`);
  if (d.marcarCancelada) await d.marcarCancelada(v).catch((e) => console.error(`[correos de viaje] ${v.ref}: no se pudo marcar CANCELLED:`, (e as Error).message));
  if (d.avisarPO && !sent.has(`${v.ref}|${KIND_CANCELADA_OPERADOR}`)) {
    try {
      await d.avisarPO(avisoCanceladaPorOperador(v, d.adminUrl ?? ""));
      await d.markSent(v.ref, KIND_CANCELADA_OPERADOR);
    } catch (e) {
      console.error(`[correos de viaje] ${v.ref}: aviso al PO:`, (e as Error).message);
    }
  }
  return "frenar";
}

function armar(kind: AutoEmail, v: ViajeCandidato, ctx: ContextoViaje | null, d: TripEmailDeps, resenaUrls: string[] | null = null, itinerario: string | null = null) {
  const l = idiomaCorreo(v.language); // REQ-11539
  if (kind === "review") return correoResenaViaje({ lang: l, ref: v.ref, firstName: v.firstName, tourTitle: v.tripTitle, logoUrl: d.logoUrl, ...(d.whatsapp ? { whatsapp: d.whatsapp } : {}), ...(resenaUrls ? { resenaUrls } : {}) });
  const det = ctx?.detalle ?? null;
  const recogida = recogidaDelVoucher(null, v.hotel, v.optionName, det?.recogida ?? null); // REQ-11357: misma regla que el voucher
  const bajoSolicitud = !confirmadaConOperador(v) && v.solicitud ? v.solicitud : null; // REQ-11789
  const proveedor = bajoSolicitud?.proveedorId ?? v.reserva?.provider ?? det?.proveedor ?? "";
  const cal = calendarioDeViaje({
    ref: v.ref, titulo: v.tripTitle, fecha: v.date, hora: v.time || null, duracionMin: det?.duracionMin ?? null, zona: ctx?.zona ?? null,
    lugar: recogida ?? det?.puntoEncuentro ?? null, descripcion: `Travel Puzzle · ${v.ref}`, organizador: d.organizerEmail ?? "reservas@travelpuzzle.com.mx",
    email: v.email, nombre: `${v.firstName} ${v.lastName}`.trim(), now: d.now.getTime(),
  });
  return correoRecordatorio({
    itinerario, lang: l, variante: kind, ref: v.ref, firstName: v.firstName, tourTitle: v.tripTitle, optionName: v.optionName, fecha: v.date, hora: v.time || null,
    proveedor, operador: ctx?.operador ?? bajoSolicitud?.proveedor ?? null, confirmacion: bajoSolicitud ? bajoSolicitud.confirmacion : v.reserva?.supplierReference ?? null,
    bajoSolicitud: !!bajoSolicitud, emergencia: bajoSolicitud?.emergencia,
    // REQ-11789: la línea del puente solo existe si el puente está encendido y ese proveedor tiene a dónde reenviar.
    puente: kind === "dayOf" && (d.puenteOn ?? PUENTE_PROVEEDOR_ON) && contactoProveedor({ proveedorId: proveedor }) !== null,
    puntoEncuentro: det?.puntoEncuentro ?? null, mapsUrl: det?.mapsUrl ?? null, recogida, duracion: det?.duracion ?? null, queLlevar: det?.queLlevar ?? [],
    horasCancelacion: det?.horasCancelacion ?? null, calendario: cal.enlaces, logoUrl: d.logoUrl, ...(d.whatsapp ? { whatsapp: d.whatsapp } : {}),
  });
}
