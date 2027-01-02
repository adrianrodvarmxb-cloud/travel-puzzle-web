import { idiomaCompra } from "@/i18n/lib/locales"; // REQ-11537
/**
 * REQ-12533: además de Tangol, las de Big Bus (OCTO) y Extime (TourCMS); `deps` dice de quién es cada una.
 * REQ-11362 (frente #1206): vigilancia diaria de reservas de Tangol confirmadas de los próximos 14 días. Consulta
 * `GetBookingDetails` (solo lectura; la misma llamada que ya hace la reserva cuando la respuesta es dudosa) y, si Tangol
 * la canceló o le cambió la fecha, avisa al PO y le manda un correo al cliente. Cada cambio se avisa una sola vez
 * (marca en la tabla de marcas de correos). No cancela, no cobra y no reembolsa nada.
 * Raíz del dominio: orquesta; el I/O entra por parámetro.
 */
import { avisoCambioPO, cambioDeReserva, claveCambio, correoCambioCliente, enVentanaDeVigilancia, type Cambio, type DetalleRemoto, type ReservaVigilada } from "./lib/vigilancia";

/** Interruptor en código del correo al cliente (sin variable nueva; tope de 128). El aviso al PO va siempre. */
// REQ-11362
export const VIGILANCIA_CORREO_CLIENTE_ON = true;

const MAX_CONSULTAS = 40;

export interface ReservaTangolVigilada extends ReservaVigilada {
  tourTitle: string;
  firstName: string;
  email: string;
  language: string;
  /** uuid de la fila OctoBooking (para dejarla CANCELLED). */
  uuid?: string;
}

export interface VigilanciaDeps {
  enabled: boolean;
  now: Date;
  logoUrl: string;
  adminUrl: string;
  whatsapp?: string;
  /** Reservas de Tangol CONFIRMED (OctoBooking provider='tangol') con su solicitud. */
  listConfirmadas(): Promise<ReservaTangolVigilada[]>;
  /** REQ-11419: con la confirmación OX; por folio SOL-… Tangol responde «unknown» a las reservas reales (REQ-11337). */
  details(ref: string, confirmacion?: string | null): Promise<DetalleRemoto>;
  /** REQ-11419: OctoBooking CONFIRMED → CANCELLED cuando Tangol la canceló (sin mover dinero). */
  marcarCancelada?(r: ReservaTangolVigilada): Promise<boolean>;
  sentKinds(refs: string[]): Promise<Set<string>>;
  markSent(ref: string, kind: string): Promise<void>;
  avisarPO(m: { subject: string; text: string }): Promise<unknown>;
  sendCustomer(m: { to: string; subject: string; html: string; text: string }): Promise<unknown>;
}

type DepsNotificar = Pick<VigilanciaDeps, "logoUrl" | "whatsapp" | "sendCustomer" | "markSent">;

/** REQ-12533: correo al viajero y marca (el itinerario la muestra); lo usan la vigilancia y la confirmación del equipo. */
export async function notificarCambio(x: ReservaTangolVigilada, c: Cambio, d: DepsNotificar): Promise<void> {
  if (VIGILANCIA_CORREO_CLIENTE_ON && x.email.includes("@")) {
    await d.sendCustomer({ to: x.email, ...correoCambioCliente({ ...x, lang: idiomaCompra(x.language) /* REQ-11539 */, logoUrl: d.logoUrl, ...(d.whatsapp ? { whatsapp: d.whatsapp } : {}) }, c) });
  }
  await d.markSent(x.ref, claveCambio(c));
}

/** REQ-12533: el equipo registra la fecha que el proveedor avisó por correo. Solo avisa lo que el viajero aún no sabe. */
export async function confirmarCambioFecha(x: ReservaTangolVigilada, nueva: string, d: DepsNotificar & Pick<VigilanciaDeps, "sentKinds">): Promise<"avisado" | "sin_cambio"> {
  const sent = await d.sentKinds([x.ref]);
  const kind = claveCambio({ tipo: "fecha", nueva });
  if (sent.has(`${x.ref}|${kind}`)) return "sin_cambio";
  if (x.fecha.trim().slice(0, 10) === nueva) {
    // Regresó a la reservada: la marca quita el aviso del itinerario, sin correo.
    if ([...sent].some((k) => k.startsWith(`${x.ref}|viaje_vigilancia_fecha_`))) await d.markSent(x.ref, kind);
    return "sin_cambio";
  }
  await notificarCambio(x, { tipo: "fecha", nueva }, d);
  return "avisado";
}

// REQ-11362
export async function runVigilanciaTangol(d: VigilanciaDeps) {
  const r = { checked: 0, changed: 0, failed: 0 };
  if (!d.enabled) return r;
  const reservas = (await d.listConfirmadas()).filter((x) => enVentanaDeVigilancia(x.fecha, d.now)).slice(0, MAX_CONSULTAS);
  const sent = await d.sentKinds(reservas.map((x) => x.ref));
  for (const x of reservas) {
    r.checked++;
    try {
      const remoto = await d.details(x.ref, x.confirmacion);
      const c = cambioDeReserva(x, remoto);
      // REQ-12533: la fecha regresó a la reservada: queda la marca (sin correo) y el itinerario quita el aviso.
      const local = x.fecha.trim().slice(0, 10);
      if (!c && remoto.status === "confirmed" && remoto.travelDate?.startsWith(local) && [...sent].some((k) => k.startsWith(`${x.ref}|viaje_vigilancia_fecha_`))) {
        await d.markSent(x.ref, claveCambio({ tipo: "fecha", nueva: local }));
      }
      if (!c || sent.has(`${x.ref}|${claveCambio(c)}`)) continue;
      await d.avisarPO(avisoCambioPO(x, c, d.adminUrl));
      await notificarCambio(x, c, d);
      r.changed++;
      // REQ-11419: la base deja de decir CONFIRMED (así no salen recordatorios ni se vuelve a vigilar). Sin dinero.
      if (c.tipo === "cancelada" && d.marcarCancelada) {
        await d.marcarCancelada(x).catch((e: unknown) => console.error(`[vigilancia tangol] ${x.ref}: no se pudo marcar CANCELLED:`, (e as Error).message));
      }
    } catch (e) {
      r.failed++;
      console.error(`[vigilancia tangol] ${x.ref}:`, (e as Error).message);
    }
  }
  return r;
}
