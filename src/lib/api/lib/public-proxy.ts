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
const zTour = z.object({
  id: z.number(), updatedAt: z.string().nullish(), title: z.unknown(), brief: z.unknown(), description: z.unknown(),
  providerTitle: z.string().nullish(), providerPhone: z.string().nullish(), URL: z.string().nullish(), URLs: z.unknown(),
  price: z.unknown(), length: z.string().nullish(), meetingPoint: z.unknown(), cityId: z.number().nullish(), countryId: z.number().nullish(),
  includes: z.unknown(), POIs: z.unknown(), titleImageURL: z.string().nullish(), categoryId: z.number().nullish(),
  images: z.unknown(), videoURL: z.string().nullish(), rating: z.number().nullish(), reviewsNumber: z.number().nullish(),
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
