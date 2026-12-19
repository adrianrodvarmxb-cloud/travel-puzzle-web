/**
 * REQ-11669 · Catálogo de Travelzee (Eurowelcome): GET /activities/ → productos con la forma de Travel Puzzle. Puro.
 * Tolerante: cada actividad se valida sola; la que no tiene id, url o nombre se descarta y se cuenta, sin tumbar el resto.
 * No publica nada: el alta en el sitio pasa por el candado de publicación (src/proveedores/lib/publicacion.ts).
 */
import { z } from "zod";

const num = z.coerce.number().catch(0);
const bool = z.coerce.number().catch(0).transform((n) => n === 1);

const actividadSchema = z.object({
  activity_id: z.coerce.number().int().positive(),
  url: z.string().min(1),
  name: z.string().min(1),
  activity_type: z.string().catch(""),
  city: z.string().catch(""),
  country: z.string().catch(""),
  short_description: z.string().catch(""),
  duration: num,
  hotel_nights: num,
  cut_off: num,
  children_allowed: bool,
  disabled_people: bool,
  main_image: z.string().nullable().catch(null),
  currency: z.string().catch(""),
  min_price: num,
  status: num,
  external_checkout: z.string().nullable().catch(null),
  op_lang: z.string().nullable().catch(null),
  duration_detail: z.object({ days: num }).catch({ days: 0 }),
});

const FORMATO: Record<string, "circuito" | "excursion" | "actividad"> = { tour: "circuito", excursion: "excursion", activity: "actividad" };
const MONEDA: Record<string, "GBP" | "EUR"> = { "£": "GBP", "€": "EUR", GBP: "GBP", EUR: "EUR" };

export interface ProductoEurowelcome {
  externalId: string;
  slug: string;
  nombre: string;
  formato: "circuito" | "excursion" | "actividad";
  ciudad: string;
  pais: string;
  resumen: string;
  duracionMin: number;
  dias: number;
  noches: number;
  ninos: boolean;
  accesible: boolean;
  imagen: string | null;
  moneda: "GBP" | "EUR" | null;
  desde: number;
  corteHoras: number;
  idiomaOperacion: string | null;
  /** Aprobada (status 2) y sin checkout en la web de un tercero: se puede reservar por la API. */
  reservable: boolean;
}

const textoPlano = (html: string) => html.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();

// REQ-11669
export function leerCatalogo(resp: unknown): { productos: ProductoEurowelcome[]; descartadas: number } {
  const lista = z.object({ data: z.array(z.unknown()) }).safeParse(resp);
  if (!lista.success) return { productos: [], descartadas: 0 };
  const productos: ProductoEurowelcome[] = [];
  let descartadas = 0;
  for (const crudo of lista.data.data) {
    const p = actividadSchema.safeParse(crudo);
    if (!p.success) {
      descartadas++;
      continue;
    }
    const a = p.data;
    productos.push({
      externalId: String(a.activity_id),
      slug: a.url,
      nombre: a.name,
      formato: FORMATO[a.activity_type] ?? "actividad",
      ciudad: a.city,
      pais: a.country,
      resumen: textoPlano(a.short_description),
      duracionMin: a.duration,
      dias: a.duration_detail.days,
      noches: a.hotel_nights,
      ninos: a.children_allowed,
      accesible: a.disabled_people,
      imagen: a.main_image || null,
      moneda: MONEDA[a.currency] ?? null,
      desde: a.min_price,
      corteHoras: a.cut_off,
      idiomaOperacion: a.op_lang,
      reservable: a.status === 2 && !a.external_checkout,
    });
  }
  return { productos, descartadas };
}
