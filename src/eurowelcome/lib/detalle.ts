/**
 * REQ-12455 · Detalle de una actividad de Travelzee (GET /activities/:url) → lo que pinta la ficha. Puro y tolerante:
 * cada pieza que falta o no cuadra sale vacía. Todo sale como texto plano: el HTML del proveedor nunca llega a la página.
 */
import { z } from "zod";
import { leerExtras } from "./extras";

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " ", "#39": "'" };
const texto = (html: unknown): string =>
  typeof html === "string"
    ? html.replace(/<[^>]*>/g, "").replace(/&(amp|lt|gt|quot|nbsp|#39);/g, (_, e: string) => ENTIDADES[e]).replace(/\s+/g, " ").trim()
    : "";

const lista = <T extends z.ZodTypeAny>(item: T) =>
  z.preprocess((v) => (Array.isArray(v) ? v : []), z.array(z.unknown())).transform((xs) => xs.flatMap((x) => { const p = item.safeParse(x); return p.success ? [p.data as z.output<T>] : []; }));

const lineas = lista(z.string().transform(texto)).transform((xs) => xs.filter(Boolean));
const imagen = z.object({ url: z.string().url().startsWith("https://"), alt_text: z.string().catch("") });

const detalleSchema = z.object({
  status: z.literal("successful"),
  data: z.object({
    description: z.string().catch(""),
    cancellation_policy: z.string().catch(""),
    main_image: imagen.nullable().catch(null),
    images: lista(imagen),
    included: lineas,
    excluded: lineas,
    notes: lineas,
    parsed_itinerary: lista(z.object({ day: z.coerce.number().int().positive(), title: z.string().catch(""), content: lineas })),
    pickups: lista(z.object({ id: z.number().int(), name: z.string().min(1) })),
    hotels: lista(z.object({ name: z.string().min(1), rating: z.coerce.number().catch(0), city_name: z.string().catch("") })),
    tour_cities: lista(z.object({ city_name: z.string().min(1) })),
    extra_fields: z.unknown().optional(),
  }),
});

// REQ-12455
export function leerDetalle(resp: unknown) {
  const p = detalleSchema.safeParse(resp);
  if (!p.success) return null;
  const d = p.data.data;
  const principal = d.main_image;
  return {
    descripcion: texto(d.description),
    cancelacion: d.cancellation_policy.split(/<\/p>|<br\s*\/?>/i).map(texto).filter(Boolean),
    itinerario: d.parsed_itinerary.map((x) => ({ dia: x.day, titulo: texto(x.title), puntos: x.content })).sort((a, b) => a.dia - b.dia),
    incluye: d.included,
    noIncluye: d.excluded,
    notas: d.notes,
    fotos: [...(principal ? [principal] : []), ...d.images].map((i) => ({ url: i.url, alt: i.alt_text })),
    recogidas: d.pickups.map((x) => ({ id: x.id, nombre: x.name })),
    hoteles: d.hotels.map((h) => ({ nombre: h.name, estrellas: h.rating, ciudad: h.city_name })),
    ciudades: d.tour_cities.map((c) => c.city_name),
    extras: leerExtras(d.extra_fields), // REQ-12457
  };
}
