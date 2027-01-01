/**
 * REQ-11562 · API de Travelzee (portal de agentes de Eurowelcome), lógica pura del flujo de reserva según su
 * documentación pública (apidev.travelzee.com/docs): login Basic → token Bearer → tarifas de la actividad →
 * canasta (POST /basket) → leer canasta (GET /basket/:id) → checkout → reserva (GET/DELETE /mybooking/:id).
 * Respuestas validadas con Zod; lo que no cuadra devuelve null, nunca lanza al leer.
 */
import { z } from "zod";
import { extrasDeCheckout, leerExtras, type CampoExtra, type ValoresExtra } from "./extras";

const ok = <T extends z.ZodTypeAny>(data: T) => z.object({ status: z.literal("successful"), data });

// REQ-11562
export function basicAuth(usuario: string, password: string): string {
  return `Basic ${btoa(`${usuario}:${password}`)}`;
}

// REQ-11562
export function tokenDeLogin(resp: unknown): string | null {
  const p = ok(z.object({ token: z.string().min(1) })).safeParse(resp);
  return p.success ? p.data.data.token : null;
}

const tarifasSchema = ok(
  z.object({
    rates: z.array(z.object({ date: z.string(), hour: z.string().nullable(), pax_available: z.coerce.number(), prices: z.record(z.string(), z.number()) })),
  }),
);

export interface Salida {
  date: string;
  hour: string | null;
  bandas: string[];
}

/** Primera salida con lugares en o después de `desde` (YYYY-MM-DD). Producción manda pax_available como texto (REQ-11670). */
// REQ-11562, REQ-11670
export function elegirTarifa(resp: unknown, desde: string): Salida | null {
  const p = tarifasSchema.safeParse(resp);
  if (!p.success) return null;
  const r = p.data.data.rates.find((x) => x.date >= desde && x.pax_available > 0);
  return r ? { date: r.date, hour: r.hour, bandas: Object.keys(r.prices) } : null;
}

// REQ-11562
export function cuerpoCanasta(i: { activity: string; date: string; hour: string | null; bandas: string[]; banda: string; cantidad: number; pickupId?: number }) {
  if (!i.bandas.includes(i.banda)) throw new Error(`Banda ${i.banda} no existe en la tarifa`);
  if (!Number.isInteger(i.cantidad) || i.cantidad < 1) throw new Error("Cantidad inválida");
  // Travelzee exige todas las bandas de la tarifa en pax, aunque vayan en 0.
  const pax = Object.fromEntries(i.bandas.map((b) => [b, b === i.banda ? i.cantidad : 0]));
  return { basket_id: null, services: { activity: i.activity, date: i.date, hour: i.hour, pax, ...(i.pickupId !== undefined ? { pickup_id: i.pickupId } : {}) } };
}

const canastaSchema = ok(
  z.object({
    id: z.number(),
    credit_suitable: z.boolean().optional(),
    gross_total_price: z.number().optional().catch(undefined),
    currency: z.string().optional().catch(undefined),
    requires_confirmation: z.boolean().optional(),
    items: z.array(
      z.object({
        basket_element_id: z.number(),
        pax: z.array(z.object({ name: z.string(), amount: z.number(), pax_included: z.number().default(1) })),
        pax_information_required: z.array(z.string()).default([]),
        extra_fields: z.array(z.unknown()).default([]),
      }),
    ),
  }),
);

export interface Canasta {
  id: number;
  creditSuitable: boolean;
  /** Algún elemento pide campos extra (traslados, vuelos). */
  tieneExtras: boolean;
  /** Cuáles, por elemento (REQ-12457). */
  extras: { basketElementId: number; campos: CampoExtra[] }[];
  lugares: { basketElementId: number; band: string }[];
  requeridos: string[];
  /** Total público de la canasta y su moneda (REQ-12461); null si no vienen. */
  total: number | null;
  moneda: "GBP" | "EUR" | null;
}

// REQ-11562
export function leerCanasta(resp: unknown): Canasta | null {
  const p = canastaSchema.safeParse(resp);
  if (!p.success) return null;
  const d = p.data.data;
  const lugares = d.items.flatMap((it) =>
    it.pax.flatMap((px) => Array.from({ length: px.amount * px.pax_included }, () => ({ basketElementId: it.basket_element_id, band: px.name }))),
  );
  return {
    id: d.id,
    creditSuitable: d.credit_suitable ?? false,
    tieneExtras: d.items.some((it) => it.extra_fields.length > 0),
    extras: d.items.map((it) => ({ basketElementId: it.basket_element_id, campos: leerExtras(it.extra_fields) })).filter((e) => e.campos.length),
    lugares,
    requeridos: [...new Set(d.items.flatMap((it) => it.pax_information_required))],
    total: d.gross_total_price ?? null,
    moneda: d.currency === "£" || d.currency === "GBP" ? "GBP" : d.currency === "€" || d.currency === "EUR" ? "EUR" : null,
  };
}

export interface Titular {
  name: string;
  surname: string;
  email: string;
  phone: string;
}
export interface Pasajero {
  name: string;
  surname: string;
  title: "Mr" | "Ms" | "Mrs";
  email?: string;
  phone?: string;
  id_document?: string;
  date_of_birth?: string;
  flight_number?: string;
  nationality?: string;
}

// REQ-11562, REQ-12457
export function cuerpoCheckout(c: Canasta, details: Titular, pasajeros: Pasajero[], o: { referencia?: string; valores?: ValoresExtra } = {}) {
  if (pasajeros.length !== c.lugares.length) throw new Error(`Se necesitan ${c.lugares.length} pasajeros y llegaron ${pasajeros.length}`);
  const faltan = c.requeridos.filter((f) => !pasajeros.every((p) => (p as unknown as Record<string, string | undefined>)[f]));
  if (faltan.length) throw new Error(`Faltan datos que pide la actividad: ${faltan.join(", ")}`);
  const extra_fields = c.extras.flatMap((e) => extrasDeCheckout(e.basketElementId, e.campos, o.valores ?? {}).extra_fields);
  return {
    basket_id: c.id,
    details,
    pax: c.lugares.map((l, i) => ({ basket_element_id: l.basketElementId, band: l.band, ...pasajeros[i] })),
    // shortcut: el nombre sale de GET /mybooking (su doc no lo muestra en el ejemplo del POST); confirmar en desarrollo.
    ...(o.referencia ? { agent_reference: o.referencia } : {}),
    ...(extra_fields.length ? { extra_fields } : {}),
  };
}

// REQ-11562
export function idDeCheckout(resp: unknown): number | null {
  const p = ok(z.object({ booking_id: z.number() })).safeParse(resp);
  return p.success ? p.data.data.booking_id : null;
}

const ESTADOS: Record<number, "por_confirmar" | "confirmada" | "cancelada"> = { 0: "por_confirmar", 1: "confirmada", 5: "cancelada" };

// REQ-11562
export function leerReserva(resp: unknown): { id: number; estado: "por_confirmar" | "confirmada" | "cancelada" | "otro" } | null {
  const p = ok(z.object({ booking_id: z.number(), status: z.number() })).safeParse(resp);
  return p.success ? { id: p.data.data.booking_id, estado: ESTADOS[p.data.data.status] ?? "otro" } : null;
}
