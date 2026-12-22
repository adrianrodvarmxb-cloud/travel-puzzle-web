/**
 * REQ-1593: «Mis reservas» junta las reservas de tours y las solicitudes de viajes hechas con el mismo correo. Puro.
 * Orden: próximas primero (la más cercana arriba), luego las pasadas (la más reciente arriba); sin fecha, al final.
 */
export interface TourBookingRow {
  refNumber: string; manageToken: string; title: string; eventDate: string | null;
  status: string; paymentStatus: string | null; price: number; currency: string | null;
}
/** REQ-11365: fila de `OctoBooking` (Tangol y Big Bus) ligada a la solicitud; `delivery` es el JSON crudo. */
export interface ProviderBookingRow { provider: string; status: string; supplierReference: string | null; delivery: string | null }
export interface TripRequestRow {
  ref: string; tripTitle: string; date: string; status: string; createdAt: Date;
  /** REQ-11365: lo que Mi cuenta muestra de una reserva con proveedor (opcional: las filas viejas siguen igual). */
  time?: string | null; hotel?: string | null; booking?: ProviderBookingRow | null;
  /** REQ-11667: el operador espera datos del viajero (pasaporte, vuelos…) que la compra no trajo. */
  datosPendientes?: boolean;
}

export interface AccountBooking {
  kind: "tour" | "request" | "booking"; ref: string; title: string; date: string | null;
  upcoming: boolean; statusLabel: string; href: string | null;
  /** REQ-11365: solo en reservas con proveedor (Tangol, Big Bus). */
  time?: string | null; meetingPoint?: string | null; voucherHref?: string | null; helpHref?: string | null;
  tickets?: { label: string; url: string }[];
  /** REQ-11398: «Cancelar mi reserva» (solo Tangol confirmada y próxima, con la cancelación encendida). */
  cancelHref?: string | null;
  /** REQ-11667: «Datos para el operador» (solo si el operador los espera). */
  datosHref?: string | null;
}

const REQUEST_STATUS: Record<string, string> = {
  new: "Solicitud recibida", contacted: "En contacto", quoted: "Cotizada", held: "Tarjeta retenida", paid: "Pagada", closed: "Cerrada",
  // REQ-11365: estados de la compra directa (Big Bus) que antes caían en «En revisión».
  holding: "Pago en proceso", confirmed: "Confirmada", needs_attention: "Estamos confirmando tu reserva", expired: "Pago vencido",
  failed: "No se completó", cancel_refund_pending: "Cancelación en proceso",
};

/** REQ-11365: nombre del proveedor que ve el cliente (clave de `OctoBooking.provider`). */
const PROVIDER_NAME: Record<string, string> = { tangol: "Tangol", "bigbus-octo": "Big Bus" };

function ticketsFrom(delivery: string | null): { label: string; url: string }[] {
  if (!delivery) return [];
  try {
    const d = JSON.parse(delivery) as { items?: { kind?: string; pdfUrl?: string | null }[] };
    return (d.items ?? []).filter((it) => typeof it.pdfUrl === "string" && it.pdfUrl.startsWith("https://"))
      .map((it, n) => ({ label: it.kind === "voucher" ? "Boleto (PDF)" : `Boleto ${n + 1} (PDF)`, url: it.pdfUrl as string }));
  } catch {
    return [];
  }
}

/**
 * REQ-11365: una solicitud con reserva del proveedor. Confirmada → «Confirmada · Tangol OX2528», voucher y botón de
 * ayuda (WhatsApp con el folio; nunca cancela solo ni mueve dinero). Sin confirmar, sigue con el estado de la solicitud.
 */
// REQ-11365
function requestView(r: TripRequestRow, date: string | null, whatsapp: string | null | undefined, selfCancel = false): AccountBooking {
  const base: AccountBooking = { kind: "request", ref: r.ref, title: r.tripTitle, date, upcoming: false, statusLabel: REQUEST_STATUS[r.status] ?? "En revisión", href: null,
    ...(r.datosPendientes ? { datosHref: `/mi-cuenta/reservas/${encodeURIComponent(r.ref)}/datos` } : {}) }; // REQ-11667
  const b = r.booking;
  const name = b ? PROVIDER_NAME[b.provider] : undefined;
  if (!b || !name) return base;
  const conf = b.supplierReference?.trim() || "";
  const who = `${name}${conf ? ` ${conf}` : ""}`;
  if (b.status === "CANCELLED") return { ...base, kind: "booking", statusLabel: `Cancelada · ${who}` };
  if (b.status !== "CONFIRMED") return base;
  const time = r.time && /^\d{2}:\d{2}/.test(r.time) ? r.time.slice(0, 5) : null;
  const wa = (whatsapp ?? "").replace(/\D/g, "");
  const text = `Hola Mila, quiero pedir un cambio o cancelación de mi reserva ${r.ref} (${who}).`;
  return {
    ...base, kind: "booking", statusLabel: `Confirmada · ${who}`, time,
    meetingPoint: r.hotel?.trim() || null,
    voucherHref: `/mi-cuenta/reservas/${encodeURIComponent(r.ref)}/voucher`,
    helpHref: wa ? `https://wa.me/${wa}?text=${encodeURIComponent(text)}` : "/contacto",
    tickets: ticketsFrom(b.delivery),
    // REQ-11398
    ...(selfCancel && b.provider === "tangol" && conf ? { cancelHref: `/mi-cuenta/reservas/${encodeURIComponent(r.ref)}/cancelar` } : {}),
  };
}

function tourStatus(r: TourBookingRow): string {
  if (r.status !== "active") return "Cancelada";
  if (r.paymentStatus === "pending" || r.paymentStatus === "review") return "Pago pendiente";
  if (r.paymentStatus === "expired") return "Pago vencido";
  return "Confirmada";
}

/** REQ-1593: D1 crudo puede entregar la fecha como Date; se normaliza a "AAAA-MM-DD[ HH:MM:SS]". */
export function dateText(v: unknown, withTime: boolean): string | null {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : withTime ? v.toISOString().slice(0, 19).replace("T", " ") : v.toISOString().slice(0, 10);
  return typeof v === "string" && v ? v : null;
}

/** "2026-12-01 10:00:00" o "2026-12-01" → milisegundos; NaN si no es fecha. */
function when(date: string | null): number {
  if (!date || !/^\d{4}-\d{2}-\d{2}/.test(date)) return NaN;
  return Date.parse(`${date.slice(0, 10)}T${date.length >= 16 ? date.slice(11, 16) : "00:00"}:00Z`);
}

export function accountBookings(o: { tours: TourBookingRow[]; requests: TripRequestRow[]; now: Date; whatsapp?: string | null; selfCancel?: boolean }): AccountBooking[] {
  const items = [
    ...o.tours.map((r) => ({ d: dateText(r.eventDate, true), r })).map(({ d, r }) => ({ t: when(d), b: { kind: "tour" as const, ref: r.refNumber, title: r.title, date: d, statusLabel: tourStatus(r), href: `/reserva/${r.manageToken}` } })),
    ...o.requests.map((r) => ({ d: dateText(r.date, false), r })).map(({ d, r }) => ({ t: when(d), b: requestView(r, d, o.whatsapp, o.selfCancel === true) })),
  ];
  const today = o.now.getTime() - 24 * 3600 * 1000;
  const up = items.filter((i) => i.t >= today).sort((a, b) => a.t - b.t);
  const past = items.filter((i) => i.t < today).sort((a, b) => b.t - a.t);
  const none = items.filter((i) => Number.isNaN(i.t));
  // REQ-11398: una reserva pasada o sin fecha nunca ofrece «Cancelar mi reserva».
  const sinCancelar = <T extends object>(b: T): Omit<T, "cancelHref"> => { if (!("cancelHref" in b)) return b; const { cancelHref: _c, ...rest } = b as T & { cancelHref?: unknown }; return rest; };
  return [...up.map((i) => ({ ...i.b, upcoming: true })), ...past.map((i) => ({ ...sinCancelar(i.b), upcoming: false })), ...none.map((i) => ({ ...sinCancelar(i.b), upcoming: false }))];
}
