/**
 * REQ-11006 (auditoría 4-12-2026, H06): los proxies públicos de la API de FREETOUR (/api/freetour/tours/[id],
 * /tours/[id]/events y /event/[id]) solo reenvían campos públicos validados, solo aceptan ids numéricos y nunca
 * exponen mensajes internos de error. Lógica pura: las rutas hacen el I/O.
 */
import { z } from "zod";

// REQ-11006
export function publicTourId(raw: string | undefined | null): string | null {
  return raw && /^\d{1,10}$/.test(raw) ? raw : null;
}

/** Campos de `TourAPI` que usa la ficha (`transformFTTourToUITour`); lo demás del proveedor se descarta. */
// REQ-11091: también los objetos anidados se filtran (z.object descarta llaves desconocidas) y no sale `providerPhone`.
const zLang = z.object({ en: z.string().nullish(), es: z.string().nullish(), pt: z.string().nullish(), de: z.string().nullish(), fr: z.string().nullish(), it: z.string().nullish() });
const zTour = z.object({
  id: z.number(), updatedAt: z.string().nullish(), title: zLang.nullish(), brief: zLang.nullish(), description: zLang.nullish(),
  providerTitle: z.string().nullish(), URL: z.string().nullish(), URLs: zLang.nullish(),
  price: z.object({ value: z.number().nullish(), currency: z.string().nullish() }).nullish(), length: z.string().nullish(),
  meetingPoint: z.object({ title: z.string().nullish(), coordinates: z.string().nullish(), googlePlaceId: z.string().nullish() }).nullish(),
  cityId: z.number().nullish(), countryId: z.number().nullish(), includes: z.array(z.string()).nullish(),
  POIs: z.array(z.object({ id: z.number().nullish(), title: z.string().nullish(), googlePlaceId: z.string().nullish() })).nullish(),
  titleImageURL: z.string().nullish(), categoryId: z.number().nullish(),
  images: z.array(z.object({ id: z.number().nullish(), URL: z.string() })).nullish(), videoURL: z.string().nullish(),
  rating: z.number().nullish(), reviewsNumber: z.number().nullish(),
});

// REQ-11006
export function publicTour(raw: unknown): { data: z.infer<typeof zTour>; status: number } {
  const r = raw as { data?: unknown; status?: number } | null;
  return { data: zTour.parse(r?.data), status: r?.status ?? 200 };
}

const zEvent = z.object({ id: z.number(), tourId: z.number(), language: z.string(), date: z.string(), utcDate: z.string().optional() });

// REQ-11006: un registro malo se descarta (y se registra), no tumba la respuesta.
export function publicEvents(raw: unknown): { data: z.infer<typeof zEvent>[]; status: number } {
  const r = raw as { data?: unknown[]; status?: number } | null;
  const data: z.infer<typeof zEvent>[] = [];
  for (const e of Array.isArray(r?.data) ? r!.data : []) {
    const p = zEvent.safeParse(e);
    if (p.success) data.push(p.data);
    else console.warn("[freetour-proxy] evento descartado:", p.error.issues[0]?.path.join("."));
  }
  return { data, status: r?.status ?? 200 };
}

// REQ-11006
export function proxyError(error: unknown): { status: number; body: { error: string } } {
  const s = Number((error as { status?: unknown } | null)?.status);
  const status = s === 400 || s === 404 || s === 504 ? s : 502;
  return { status, body: { error: status === 404 ? "No encontrado" : "No disponible por ahora" } };
}
