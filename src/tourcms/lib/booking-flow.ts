/**
 * REQ-11174 · Reglas del flujo de reserva de TourCMS que pide Palisis (correo del 9 dic 2026):
 * 1) Check availability, 2) Start new booking (con pickup_key si hay recogida), 3) Commit new booking;
 * y la cancelación por API obligatoria antes de conectar cualquier cuenta real. Puro.
 */
import { TOURCMS_TEST_CHANNEL_ID } from "./config";
import { asArray, text, type StartCustomer, type XmlNode } from "./xml";
import { pasesTourcms } from "./pases";
import type { EntregaPases } from "@/booking/lib/pases";

export interface AvailabilityQuery {
  tourId: number;
  /** YYYY-MM-DD */
  date: string;
  /** rate_id de Show Tour → cantidad de personas. */
  rates: Record<string, number>;
}

// REQ-11174
export function availabilityPath(q: AvailabilityQuery): string {
  if (!Number.isInteger(q.tourId) || q.tourId <= 0) throw new Error("tourId inválido");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(q.date)) throw new Error("Fecha inválida (YYYY-MM-DD)");
  const params = new URLSearchParams({ id: String(q.tourId), date: q.date });
  const rates = Object.entries(q.rates).filter(([, n]) => n > 0);
  if (rates.length === 0) throw new Error("Hace falta al menos una tarifa con personas");
  for (const [rateId, n] of rates) {
    if (!/^[A-Za-z0-9_]+$/.test(rateId) || !Number.isInteger(n)) throw new Error(`Tarifa inválida: ${rateId}`);
    params.set(rateId, String(n));
  }
  return `/c/tour/datesprices/checkavail.xml?${params.toString()}`;
}

export interface Pickup {
  key: string;
  name: string;
}

export interface AvailableComponent {
  componentKey: string;
  startDate: string;
  startTime: string;
  totalPrice: number;
  currency: string;
  note: string;
  pickups: Pickup[];
}

// REQ-11174
export function parseAvailability(response: XmlNode): AvailableComponent[] {
  const box = (response.available_components ?? {}) as XmlNode;
  return asArray(box.component as XmlNode | XmlNode[]).flatMap((c) => {
    const key = text(c.component_key);
    const price = Number(text(c.total_price));
    if (!key || !Number.isFinite(price)) return []; // registro malo: se descarta
    const pickupBox = (c.pickup_points ?? {}) as XmlNode;
    return [{
      componentKey: key,
      startDate: text(c.start_date),
      startTime: text(c.start_time),
      totalPrice: price,
      currency: text(c.sale_currency),
      note: text(c.note),
      pickups: asArray(pickupBox.pickup as XmlNode | XmlNode[])
        .map((p) => ({ key: text(p.pickup_key), name: text(p.pickup_name ?? p.name) }))
        .filter((p) => p.key),
    }];
  });
}

/** Elige el componente de la hora pedida; sin hora, solo si hay uno (con varios no se adivina). */
// REQ-11174
export function pickComponent(components: AvailableComponent[], startTime?: string): AvailableComponent | null {
  if (startTime) return components.find((c) => c.startTime === startTime) ?? null;
  return components.length === 1 ? components[0] : null;
}

export type StartOutcome =
  | { kind: "held"; bookingId: string; holdSeconds: number; total: number; currency: string; commission: number | null }
  | { kind: "unavailable" }
  | { kind: "error"; error: string };

// REQ-11174
export function startOutcome(response: XmlNode): StartOutcome {
  const error = text(response.error);
  if (error !== "OK") {
    const sub = text(response.supplier_subsystem_message); // REQ-12492
    return { kind: "error", error: [error || "Sin código de error", sub].filter(Boolean).join(": ") };
  }
  const b = (response.booking ?? {}) as XmlNode;
  if (Number(text(b.unavailable_component_count)) > 0) return { kind: "unavailable" };
  const bookingId = text(b.booking_id);
  if (!bookingId) return { kind: "error", error: "Sin booking_id" };
  const commission = text(b.commission);
  return {
    kind: "held",
    bookingId,
    holdSeconds: Number(text(b.hold_time_seconds)) || 0,
    total: Number(text(b.sales_revenue)) || 0,
    currency: text(b.sale_currency),
    commission: commission === "" ? null : Number(commission),
  };
}

export type CommitOutcome =
  | { kind: "confirmed"; bookingId: string; voucherUrl: string; /** REQ-11187 */ pases: EntregaPases }
  | { kind: "provisional"; bookingId: string }
  | { kind: "error"; error: string };

// REQ-11174
export function commitOutcome(response: XmlNode): CommitOutcome {
  const error = text(response.error);
  if (error !== "OK") {
    const sub = text(response.supplier_subsystem_message);
    return { kind: "error", error: sub ? `${error}: ${sub}` : error || "Sin código de error" };
  }
  const b = (response.booking ?? {}) as XmlNode;
  const bookingId = text(b.booking_id);
  const status = text(b.status);
  if (status === "2") return { kind: "confirmed", bookingId, voucherUrl: text(b.voucher_url), pases: pasesTourcms(b) }; // REQ-11187
  if (status === "1") return { kind: "provisional", bookingId };
  return { kind: "error", error: `Estado ${status || "vacío"} tras confirmar` };
}

export type CancelOutcome = { kind: "cancelled"; already: boolean } | { kind: "error"; error: string };

/** «PREVIOUSLY CANCELLED» cuenta como cancelada (lo recomienda TourCMS). */
// REQ-11174
export function cancelOutcome(response: XmlNode): CancelOutcome {
  const error = text(response.error);
  if (error === "OK") return { kind: "cancelled", already: false };
  if (error === "PREVIOUSLY CANCELLED") return { kind: "cancelled", already: true };
  return { kind: "error", error: error || "Sin código de error" };
}

// REQ-12435: la prueba del canal 3930 cancela siempre, salvo que se pida dejar confirmada (Palisis revisa el voucher).
export function cancelarPrueba(kind: CommitOutcome["kind"], dejarConfirmada: boolean): boolean {
  return !(dejarConfirmada && kind === "confirmed");
}

// REQ-12471: cancela una reserva de prueba que quedó confirmada (Palisis, 31-12-2026). Solo en el canal de prueba.
export async function cancelarReservaPrueba(api: { cancelBooking(id: string, note?: string): Promise<CancelOutcome> }, channelId: number, bookingId: string): Promise<CancelOutcome> {
  if (channelId !== TOURCMS_TEST_CHANNEL_ID) throw new Error(`Solo se cancela en el canal de prueba ${TOURCMS_TEST_CHANNEL_ID}`);
  const id = bookingId.trim();
  if (!/^\d+$/.test(id)) throw new Error("Referencia de reserva inválida");
  return api.cancelBooking(id, "Prueba de integración Travel Puzzle");
}

// REQ-12492: tarifas de la reserva de prueba («r1:1,r2:1»): Palisis pide mezclar tipos de pasajero (31-12-2026).
export function tarifasDePrueba(raw: string | undefined, porDefecto: { rate: string; pax: number }): Record<string, number> {
  if (!raw?.trim()) return { [porDefecto.rate]: porDefecto.pax };
  const out: Record<string, number> = {};
  for (const parte of raw.split(",")) {
    const m = /^([A-Za-z0-9_]+):([1-9]\d?)$/.exec(parte.trim());
    if (!m || m[1] in out) throw new Error(`Tarifa inválida: ${parte}`);
    out[m[1]] = Number(m[2]);
  }
  return out;
}

// Nombres ficticios: Palisis pide nombres de persona, no el de la empresa.
const NOMBRES = [["Lucia", "Herrera"], ["Mateo", "Vargas"], ["Elena", "Cruz"], ["Diego", "Rios"], ["Ana", "Molina"], ["Bruno", "Salas"]] as const;

const NACIMIENTO: Record<string, string> = { a: "1988-05-14", c: "2019-05-14", i: "2026-05-14", s: "1955-05-14", y: "2008-05-14" };

// REQ-12492: un pasajero por agecat de la tarifa, con los required_fields de Show Tour; celular y correo del titular.
export function clientesDePrueba(agecats: string[]): StartCustomer[] {
  if (!agecats.length || agecats.length > NOMBRES.length) throw new Error(`La prueba admite de 1 a ${NOMBRES.length} personas`);
  return agecats.map((cat, i) => ({
    firstname: NOMBRES[i][0],
    surname: NOMBRES[i][1],
    ...(i === 0 && { email: "lucia.herrera@example.com", telMobile: "+525500000000" }),
    dob: NACIMIENTO[cat] ?? NACIMIENTO.a,
    nationality: "MX",
    passNum: `TEST${String(i + 1).padStart(5, "0")}`,
  }));
}
