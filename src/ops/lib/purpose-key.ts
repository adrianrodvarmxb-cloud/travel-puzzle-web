/**
 * REQ-11021 (auditoría 4-12-2026, H21): los enlaces firmados (contraseña del equipo, moderación de reseñas)
 * ya no usan CRON_SECRET. Cada propósito tiene su propia llave, derivada de LINK_SECRET (clave interna que
 * genera la publicación una sola vez). Sin LINK_SECRET devuelve "" y `verifyLink` no acepta nada (falla cerrada).
 */
export type LinkPurpose = "password-link" | "review-link" | "folio-cliente" | "itinerary-link"; // REQ-12281

// REQ-11021
export function linkSecret(env: Record<string, string | undefined>, purpose: LinkPurpose): string {
  const root = env.LINK_SECRET ?? "";
  if (!root) return "";
  return `${purpose}:${root}`;
}
