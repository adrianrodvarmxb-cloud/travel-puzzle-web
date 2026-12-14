/**
 * REQ-11405 / REQ-11406 · Reseñas propias de viajes de agencia y Big Bus (tabla `TripRequest`), como Viator, GetYourGuide
 * y Civitatis: solo reseña quien tuvo una reserva PAGADA y ya terminó el viaje (reseña verificada, nada inventado), por un
 * enlace firmado del correo post-viaje (REQ-11359); se guardan en `CustomerReview` con el folio de la solicitud
 * (`SOL-…`) y llegan a la ficha solo publicadas y con permiso. Puro: sin I/O.
 */
import type { ReviewView } from "@/reviews/load";

/** Folio de una solicitud de viaje (`requestRef`, REQ-117). */
export const TRIP_REF_PATTERN = /^SOL-\d{8}-[A-Z0-9]{1,4}$/;

/** El enlace del correo vale 60 días (el viajero puede tardar en contestar). */
export const TRIP_REVIEW_TTL_MS = 60 * 24 * 60 * 60 * 1000;

/** Solo una reserva cobrada reseña (las mismas que reciben el correo post-viaje, REQ-11359). */
const REVIEWABLE = new Set(["paid", "confirmed"]);

/** Lo que se firma: la acción y el folio (nunca sirve para otra solicitud). */
// REQ-11405
export const tripReviewPayload = (ref: string) => `viaje:${ref}`;

/**
 * ¿Ya puede reseñar? Pagada o confirmada y ya en el último día del viaje (fecha fin o fecha): el correo post-viaje
 * (REQ-11359) sale el mismo día, al terminar, así que desde ese día el enlace ya sirve.
 */
// REQ-11405
export function canReviewTrip(r: { status: string; date: string; endDate: string | null }, now: Date): boolean {
  if (!REVIEWABLE.has(r.status)) return false;
  const last = r.endDate || r.date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(last ?? "")) return false;
  const end = new Date(`${last}T00:00:00Z`);
  if (Number.isNaN(end.getTime()) || end.toISOString().slice(0, 10) !== last) return false;
  return end.getTime() <= now.getTime();
}

/** Enlace a la página de reseña del viaje; con estrellas, ya marcadas. */
// REQ-11405
export function tripReviewUrl(siteUrl: string, ref: string, exp: number, sig: string, rate?: number): string {
  const q = new URLSearchParams({ ref, exp: String(exp), sig });
  if (rate) q.set("rate", String(rate));
  return `${siteUrl.replace(/\/+$/, "")}/resenas/viaje?${q.toString()}`;
}

export interface TripReviewRow {
  id: string;
  status: string;
  consent: boolean;
  rate: number;
  content: string;
  displayName: string;
  createdAt: Date;
}

/** Reseñas de la ficha: solo publicadas con permiso, marcadas como propias (`verified`), las más recientes primero. */
// REQ-11406
export function toVerifiedReviews(rows: readonly TripReviewRow[], limit = 30): ReviewView[] {
  return rows
    .filter((r) => r.status === "published" && r.consent === true)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, limit)
    .map((r) => ({ id: r.id, verified: true, reviewerName: r.displayName, title: null, content: r.content, rate: r.rate, addedAt: r.createdAt.toISOString() }));
}
