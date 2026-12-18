/**
 * REQ-11564 (cita REQ-1337) · BeMyGuest API v2, primera etapa: catálogo y precios (lógica pura, validada con Zod).
 * Lista de productos (GET /v2/products) → filas de nuestro catálogo; calendario de precios
 * (GET /v2/product-types/{uuid}/price-lists) → salidas con lugares y precio al público y neto por categoría.
 * El neto nunca se muestra ni se guarda en el repo: solo vive en memoria para calcular el precio de venta.
 */
import { z } from "zod";

/** La API envuelve en «success» o «Success» según el endpoint (así viene en su especificación). */
function datos(resp: unknown): unknown {
  if (!resp || typeof resp !== "object") return null;
  const r = resp as Record<string, { data?: unknown } | undefined>;
  return (r.success ?? r.Success)?.data ?? null;
}

const productosSchema = z.array(z.object({ uuid: z.string().uuid(), title: z.string().min(1), typeName: z.string().nullable().optional() }));

export interface ProductoCatalogo {
  providerId: "bemyguest";
  externalId: string;
  title: string;
  tipo: string | null;
}

// REQ-11564
export function productosDeLista(resp: unknown): ProductoCatalogo[] {
  const p = productosSchema.safeParse(datos(resp));
  return p.success ? p.data.map((x) => ({ providerId: "bemyguest", externalId: x.uuid, title: x.title, tipo: x.typeName ?? null })) : [];
}

const rateSchema = z.object({ type: z.string(), category: z.string(), currency: z.string(), amount: z.number() });
const calendarioSchema = z.array(
  z.object({
    date: z.string(),
    timezone: z.string().optional(),
    timeslots: z.array(
      z.object({
        uuid: z.string(),
        startTime: z.string().nullable().optional(),
        priceId: z.string(),
        availability: z.array(z.object({ category: z.string(), quantity: z.number() })),
      }),
    ),
    prices: z.array(z.object({ id: z.string(), rates: z.array(rateSchema) })),
  }),
);

export interface Categoria {
  lugares: number;
  publico: number | null;
  neto: number | null;
  moneda: string;
}
export interface Salida {
  date: string;
  startTime: string | null;
  timeslotUuid: string;
  timezone: string | null;
  categorias: Record<string, Categoria>;
}

// REQ-11564
export function salidasDelCalendario(resp: unknown): Salida[] {
  const p = calendarioSchema.safeParse(datos(resp));
  if (!p.success) return [];
  return p.data.flatMap((dia) =>
    dia.timeslots.flatMap((ts) => {
      const rates = dia.prices.find((pr) => pr.id === ts.priceId)?.rates ?? [];
      const categorias: Record<string, Categoria> = {};
      for (const a of ts.availability) {
        if (a.quantity <= 0) continue;
        const r = (type: string) => rates.find((x) => x.category === a.category && x.type === type);
        const pub = r("retailPrice");
        categorias[a.category] = { lugares: a.quantity, publico: pub?.amount ?? null, neto: r("nettPrice")?.amount ?? null, moneda: pub?.currency ?? r("nettPrice")?.currency ?? "" };
      }
      return Object.keys(categorias).length ? [{ date: dia.date, startTime: ts.startTime ?? null, timeslotUuid: ts.uuid, timezone: dia.timezone ?? null, categorias }] : [];
    }),
  );
}
