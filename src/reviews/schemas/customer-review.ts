import { z } from "zod";

/** Lo que manda el formulario de reseña (/reserva/[token]/resena). */
export const reviewInputSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{16,128}$/),
  rate: z.number().int().min(1).max(5),
  content: z.string().trim().max(2000).optional().default(""),
  consent: z.boolean().optional().default(false),
});
export type ReviewInput = z.infer<typeof reviewInputSchema>;

/** Publicar u ocultar una reseña desde un enlace firmado. */
export const moderateInputSchema = z.object({
  id: z.string().min(1).max(64),
  action: z.enum(["publish", "hide"]),
  exp: z.number().int(),
  // REQ-11021: desde el panel (sesión ADMIN) no viaja firma.
  sig: z.string().max(200),
});

/** REQ-11405: lo que manda el formulario de reseña de un viaje (/resenas/viaje): el enlace firmado y la reseña. */
export const tripReviewInputSchema = z.object({
  ref: z.string().regex(/^SOL-\d{8}-[A-Z0-9]{1,4}$/),
  exp: z.number().int(),
  sig: z.string().min(1).max(200),
  rate: z.number().int().min(1).max(5),
  content: z.string().trim().max(2000).optional().default(""),
  consent: z.boolean().optional().default(false),
});
export type TripReviewInput = z.infer<typeof tripReviewInputSchema>;
