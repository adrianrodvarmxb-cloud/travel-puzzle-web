/**
 * REQ-11362 (frente #1206): vigilancia diaria de reservas de Tangol confirmadas de los próximos 14 días. Consulta
 * `GetBookingDetails` (solo lectura; la misma llamada que ya hace la reserva cuando la respuesta es dudosa) y, si Tangol
 * la canceló o le cambió la fecha, avisa al PO y le manda un correo al cliente. Cada cambio se avisa una sola vez
 * (marca en la tabla de marcas de correos). No cancela, no cobra y no reembolsa nada.
 * Raíz del dominio: orquesta; el I/O entra por parámetro.
 */
import { avisoCambioPO, cambioDeReserva, claveCambio, correoCambioCliente, enVentanaDeVigilancia, type DetalleRemoto, type ReservaVigilada } from "./lib/vigilancia";

/** Interruptor en código del correo al cliente (sin variable nueva; tope de 128). El aviso al PO va siempre. */
// REQ-11362
export const VIGILANCIA_CORREO_CLIENTE_ON = true;

const MAX_CONSULTAS = 40;

export interface ReservaTangolVigilada extends ReservaVigilada {
  tourTitle: string;
  firstName: string;
  email: string;
  language: string;
}

export interface VigilanciaDeps {
  enabled: boolean;
  now: Date;
  logoUrl: string;
  adminUrl: string;
  whatsapp?: string;
  /** Reservas de Tangol CONFIRMED (OctoBooking provider='tangol') con su solicitud. */
  listConfirmadas(): Promise<ReservaTangolVigilada[]>;
  details(ref: string): Promise<DetalleRemoto>;
  sentKinds(refs: string[]): Promise<Set<string>>;
  markSent(ref: string, kind: string): Promise<void>;
  avisarPO(m: { subject: string; text: string }): Promise<unknown>;
  sendCustomer(m: { to: string; subject: string; html: string; text: string }): Promise<unknown>;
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
      const c = cambioDeReserva(x, await d.details(x.ref));
      if (!c || sent.has(`${x.ref}|${claveCambio(c)}`)) continue;
      await d.avisarPO(avisoCambioPO(x, c, d.adminUrl));
      if (VIGILANCIA_CORREO_CLIENTE_ON && x.email.includes("@")) {
        await d.sendCustomer({ to: x.email, ...correoCambioCliente({ ...x, lang: x.language === "en" ? "en" : "es", logoUrl: d.logoUrl, ...(d.whatsapp ? { whatsapp: d.whatsapp } : {}) }, c) });
      }
      await d.markSent(x.ref, claveCambio(c));
      r.changed++;
    } catch (e) {
      r.failed++;
      console.error(`[vigilancia tangol] ${x.ref}:`, (e as Error).message);
    }
  }
  return r;
}
