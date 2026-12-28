/**
 * REQ-11405 / REQ-11406 · Reseñas propias de viajes (agencias y Big Bus, tabla `TripRequest`): página con enlace firmado
 * del correo post-viaje, guardado «pendiente» en `CustomerReview` con el folio de la solicitud, aviso a info@ con
 * publicar/ocultar (la misma moderación de siempre, /admin/resenas) y lectura de las publicadas para el bloque 18 de la
 * ficha. Recibe todo por parámetro (sin imports de I/O).
 */
import { buildReviewAlertEmail } from "@/notifications/lib/review-alert-email";
import type { ReviewView } from "./load";
import { adminUrl, moderationUrl, type ReviewDraft, type StoredReview } from "./customer";
import { LINK_TTL_MS, reviewerDisplayName, signLink, verifyLink } from "./lib/customer-review";
import { canReviewTrip, toVerifiedReviews, tripReviewPayload, tripReviewUrl, TRIP_REF_PATTERN, TRIP_REVIEW_TTL_MS, type TripReviewRow } from "./lib/trip-review";

export interface TripRequestForReview {
  ref: string;
  tripId: string;
  tripTitle: string;
  status: string;
  date: string;
  endDate: string | null;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  language: string;
}

export interface TripReviewDeps {
  now: Date;
  secret: string;
  siteUrl: string;
  findRequest(ref: string): Promise<TripRequestForReview | null>;
  findReviewByRef(refNumber: string): Promise<StoredReview | null>;
  saveReview(data: ReviewDraft): Promise<StoredReview>;
  notify(email: { subject: string; html: string; text: string }): Promise<unknown>;
  /** REQ-12262: tope de avisos por reserva; la reseña se guarda siempre. */
  permitirAviso?(ref: string): Promise<boolean>;
  /** Folios de las solicitudes de un viaje. */
  listRefsForTrip(tripId: string): Promise<string[]>;
  /** Reseñas de esos folios (el filtro final de publicadas y con permiso es puro). */
  listPublishedByRefs(refs: string[]): Promise<TripReviewRow[]>;
}

export interface TripReviewLink { ref: string; exp: number; sig: string }

export type TripPageState =
  | { kind: "not_found" }
  | { kind: "not_allowed"; request: TripRequestForReview }
  | { kind: "too_early"; request: TripRequestForReview }
  | { kind: "ready"; request: TripRequestForReview; existing: StoredReview | null };

/** Enlace firmado del correo post-viaje (60 días). */
// REQ-11405
export async function signTripReviewLink(ref: string, d: Pick<TripReviewDeps, "now" | "secret" | "siteUrl">, rate?: number): Promise<string> {
  const exp = d.now.getTime() + TRIP_REVIEW_TTL_MS;
  return tripReviewUrl(d.siteUrl, ref, exp, await signLink(d.secret, tripReviewPayload(ref), exp), rate);
}

/** Qué muestra /resenas/viaje para este enlace. */
// REQ-11405
export async function tripReviewPageState(q: TripReviewLink, d: TripReviewDeps): Promise<TripPageState> {
  if (!TRIP_REF_PATTERN.test(q.ref)) return { kind: "not_found" };
  if (!(await verifyLink(d.secret, tripReviewPayload(q.ref), q.exp, q.sig, d.now))) return { kind: "not_found" };
  const request = await d.findRequest(q.ref);
  if (!request) return { kind: "not_found" };
  if (!["paid", "confirmed"].includes(request.status)) return { kind: "not_allowed", request };
  if (!canReviewTrip(request, d.now)) return { kind: "too_early", request };
  return { kind: "ready", request, existing: await d.findReviewByRef(request.ref) };
}

/** Guarda (o edita) la reseña «pendiente» y avisa a info@; el aviso nunca rompe el guardado. */
// REQ-11405
export async function submitTripReview(
  input: TripReviewLink & { rate: number; content: string; consent: boolean },
  d: TripReviewDeps,
): Promise<"saved" | "not_found" | "not_allowed"> {
  const state = await tripReviewPageState(input, d);
  if (state.kind === "not_found") return "not_found";
  if (state.kind !== "ready") return "not_allowed";
  const r = state.request;
  const saved = await d.saveReview({
    refNumber: r.ref,
    tourExternalId: null,
    rate: input.rate,
    content: input.content,
    displayName: reviewerDisplayName(r.firstName, r.lastName),
    consent: input.consent,
    language: r.language === "en" ? "en" : "es",
    tourDate: r.date,
  });
  if (d.permitirAviso && !(await d.permitirAviso(r.ref))) return "saved"; // REQ-12262
  try {
    const exp = d.now.getTime() + LINK_TTL_MS;
    await d.notify(buildReviewAlertEmail({
      rate: saved.rate, content: saved.content, displayName: saved.displayName, consent: saved.consent,
      tourTitle: r.tripTitle, refNumber: r.ref, customerName: `${r.firstName} ${r.lastName}`.trim(), customerEmail: r.email, customerPhone: r.phone,
      publishUrl: await moderationUrl(d, saved.id, "publish", exp), hideUrl: await moderationUrl(d, saved.id, "hide", exp),
      adminUrl: await adminUrl(d), logoUrl: `${d.siteUrl.replace(/\/+$/, "")}/brand/logo-tp-oscuro.png`,
    }));
  } catch (error) {
    console.error(`[reseñas de viaje] no se envió el aviso de ${r.ref}:`, (error as Error).message);
  }
  return "saved";
}

/** Reseñas propias publicadas del viaje para el bloque 18; sin solicitudes, ninguna (y sin consultar reseñas). */
// REQ-11406
export async function loadTripReviews(tripId: string, d: Pick<TripReviewDeps, "listRefsForTrip" | "listPublishedByRefs">): Promise<{ items: ReviewView[]; total: number }> {
  const refs = await d.listRefsForTrip(tripId);
  if (!refs.length) return { items: [], total: 0 };
  const items = toVerifiedReviews(await d.listPublishedByRefs(refs));
  return { items, total: items.length };
}
