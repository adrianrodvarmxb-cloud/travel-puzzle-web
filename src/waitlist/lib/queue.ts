/**
 * REQ-11165 · Lista de espera (ola 8; definición del PO del 10-12-2026, REQ-10645). Puro: sin I/O, sin reloj propio.
 * Dada una fecha sin lugares, el cliente se anota. Cuando se liberan lugares, se avisa al primero de la lista que cabe
 * (orden de llegada, como Viator y GetYourGuide) por WhatsApp (Mila) y por correo, con un enlace de pago válido 2 horas.
 * Si no paga a tiempo, su turno vence y el lugar pasa al siguiente.
 * Este módulo solo decide; quien lo llama guarda los cambios, manda los avisos (WhatsApp solo con plantilla aprobada por
 * Meta y OK del PO) y crea el enlace de pago (cobro tras bandera, OK del PO). Todo entra apagado (`WAITLIST_ENABLED`).
 */

/** Ventana para pagar desde el aviso (PO, 10-12-2026). */
// REQ-11165
export const OFFER_WINDOW_MS = 2 * 60 * 60 * 1000;

export type WaitlistStatus = "waiting" | "offered" | "expired" | "paid" | "cancelled";
export type WaitlistChannel = "whatsapp" | "email";

export interface WaitlistEntry {
  id: string;
  /** Orden de llegada (ISO). */
  createdAt: string;
  people: number;
  status: WaitlistStatus;
  /** Fin de la ventana de pago (ISO) cuando está «offered». */
  expiresAt: string | null;
  email: string | null;
  /** Solo dígitos con lada; null si no dio teléfono o no aceptó WhatsApp. */
  whatsapp: string | null;
}

export interface WaitlistUpdate { id: string; status: WaitlistStatus; expiresAt: string | null }
export interface WaitlistOffer { id: string; expiresAt: string; channels: WaitlistChannel[] }
export interface WaitlistDecision { updates: WaitlistUpdate[]; offers: WaitlistOffer[] }

const t = (iso: string) => Date.parse(iso);

/**
 * ¿Se puede anotar? Solo cuando la fecha está agotada y todavía no termina. La fecha es local del destino (sin zona):
 * se cierra cuando termina ese día en la última zona horaria del mundo (UTC−12), así nunca se cierra antes de tiempo.
 */
// REQ-11165
export function canJoin(i: { seatsLeft: number | null; date: string; now: Date }): boolean {
  if (i.seatsLeft === null || i.seatsLeft > 0) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(i.date)) return false;
  return t(`${i.date}T00:00:00-12:00`) + 24 * 3600_000 > i.now.getTime();
}

/** Canales del aviso: los dos que haya (WhatsApp y correo); sin ninguno no se puede avisar. */
// REQ-11165
export function channelsFor(e: Pick<WaitlistEntry, "email" | "whatsapp">): WaitlistChannel[] {
  return [...(e.whatsapp ? (["whatsapp"] as const) : []), ...(e.email ? (["email"] as const) : [])];
}

/**
 * Decide la ronda: vence las ofertas pasadas de las 2 h y ofrece los lugares libres en orden de llegada al primero
 * que cabe (si el primero pide más lugares de los libres, se ofrece al siguiente que sí cabe, sin perder su turno).
 * `seatsFree` = lugares que hoy ofrece el proveedor para esa fecha; las ofertas vigentes ya los apartan.
 */
// REQ-11165
export function decideRound(entries: readonly WaitlistEntry[], seatsFree: number, now: Date): WaitlistDecision {
  const updates: WaitlistUpdate[] = [];
  const offers: WaitlistOffer[] = [];
  const nowMs = now.getTime();
  let held = 0;
  for (const e of entries) {
    if (e.status !== "offered") continue;
    // Una oferta sin vencimiento no es válida (`offerValid`): se vence y no aparta lugares.
    if (!e.expiresAt || t(e.expiresAt) <= nowMs) updates.push({ id: e.id, status: "expired", expiresAt: e.expiresAt });
    else held += e.people;
  }
  let free = Math.max(0, seatsFree - held);
  const queue = entries.filter((e) => e.status === "waiting").sort((a, b) => t(a.createdAt) - t(b.createdAt) || a.id.localeCompare(b.id));
  for (const e of queue) {
    if (free <= 0) break;
    if (e.people > free) continue;
    const channels = channelsFor(e);
    if (channels.length === 0) continue;
    const expiresAt = new Date(nowMs + OFFER_WINDOW_MS).toISOString();
    updates.push({ id: e.id, status: "offered", expiresAt });
    offers.push({ id: e.id, expiresAt, channels });
    free -= e.people;
  }
  return { updates, offers };
}

/** ¿El enlace de pago de esta oferta sigue vigente? (el cobro revisa esto antes de abrir el pago). */
// REQ-11165
export function offerValid(e: Pick<WaitlistEntry, "status" | "expiresAt">, now: Date): boolean {
  return e.status === "offered" && !!e.expiresAt && t(e.expiresAt) > now.getTime();
}
