/**
 * REQ-11174 · Compra directa de Extime por TourCMS: tarifas de Show Tour (`new_booking/people_selection/rate`),
 * validación de lo que pide el cliente y total del componente elegido en Check availability. Puro.
 */
import { z } from "zod";
import { asArray, text, type XmlNode } from "./xml";
import type { AvailableComponent } from "./booking-flow";
import type { PayCurrency } from "@/payments/lib/checkout";

export const MAX_PERSONAS = 20;
const COBRABLES: readonly string[] = ["MXN", "USD", "EUR"] satisfies PayCurrency[];

export interface Tarifa {
  rateId: string;
  etiqueta: string;
  /** agecat de TourCMS: a adulto, c niño, i bebé, s mayor, y joven/estudiante, f familia. */
  agecat: string;
  minimo: number;
  maximo: number;
  desde: number | null;
}

const entero = (v: unknown, def: number) => (/^\d+$/.test(text(v)) ? Number(text(v)) : def);

/** Tarifas que se pueden vender; un registro sin rate_id válido se descarta. */
// REQ-11174
export function tarifasDeShowTour(response: XmlNode): Tarifa[] {
  const tour = (response.tour ?? {}) as XmlNode;
  const sel = (((tour.new_booking ?? {}) as XmlNode).people_selection ?? {}) as XmlNode;
  return asArray(sel.rate as XmlNode | XmlNode[]).flatMap((r) => {
    const rateId = text(r.rate_id);
    if (!/^[A-Za-z0-9_]+$/.test(rateId)) return [];
    const desde = Number(text(r.from_price));
    return [{
      rateId,
      etiqueta: [text(r.label_1), text(r.label_2)].filter(Boolean).join(" ") || rateId,
      agecat: text(r.agecat) || "a",
      minimo: entero(r.minimum, 0),
      maximo: entero(r.maximum, MAX_PERSONAS),
      desde: text(r.from_price) !== "" && Number.isFinite(desde) ? desde : null,
    }];
  });
}

export const compraExtimeSchema = z.object({
  tripId: z.string().regex(/^ext-[a-z0-9]+$/),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** Hora de salida si hay varias el mismo día (pickComponent no adivina). */
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  tarifas: z.array(z.object({ rateId: z.string().regex(/^[A-Za-z0-9_]+$/), quantity: z.number().int().min(1).max(MAX_PERSONAS) })).min(1).max(10),
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(6).max(30),
  language: z.enum(["es", "en"]).default("es"),
  consent: z.literal(true),
  /** REQ-11410: confirmación del padre, madre o tutor si va un niño o un bebé. */
  guardian: z.boolean().default(false),
});
export type CompraExtime = z.output<typeof compraExtimeSchema>;

export type Revision =
  | { ok: true; porTarifa: Record<string, number>; pax: { adults: number; children: number; infants: number } }
  | { ok: false; code: "past_date" | "bad_units" };

/** Las tarifas pedidas existen en Show Tour, sin repetir, dentro de su mínimo/máximo y de 1 a 20 personas. */
// REQ-11174
export function revisarCompra(i: CompraExtime, tarifas: Tarifa[], today: string): Revision {
  if (i.date < today) return { ok: false, code: "past_date" };
  const porId = new Map(tarifas.map((t) => [t.rateId, t]));
  const total = i.tarifas.reduce((n, t) => n + t.quantity, 0);
  const dup = new Set(i.tarifas.map((t) => t.rateId)).size !== i.tarifas.length;
  const fuera = i.tarifas.some((t) => {
    const r = porId.get(t.rateId);
    return !r || t.quantity < r.minimo || t.quantity > r.maximo;
  });
  if (dup || fuera || total < 1 || total > MAX_PERSONAS) return { ok: false, code: "bad_units" };
  const pax = { adults: 0, children: 0, infants: 0 };
  for (const t of i.tarifas) {
    const cat = porId.get(t.rateId)!.agecat;
    if (cat === "i") pax.infants += t.quantity;
    else if (cat === "c" || cat === "y") pax.children += t.quantity;
    else pax.adults += t.quantity;
  }
  return { ok: true, porTarifa: Object.fromEntries(i.tarifas.map((t) => [t.rateId, t.quantity])), pax };
}

export type TotalExtime = { ok: true; amount: number; currency: PayCurrency } | { ok: false; code: "unsupported_currency" | "no_price" };

/** Total del componente (precio final de Extime para esas personas) en una moneda que se puede cobrar en pesos. */
// REQ-11174
export function totalCompra(c: AvailableComponent): TotalExtime {
  if (!Number.isFinite(c.totalPrice) || c.totalPrice <= 0) return { ok: false, code: "no_price" };
  if (!COBRABLES.includes(c.currency)) return { ok: false, code: "unsupported_currency" };
  return { ok: true, amount: c.totalPrice, currency: c.currency as PayCurrency };
}
