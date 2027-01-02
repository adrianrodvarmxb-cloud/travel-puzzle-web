import type { Consentimiento } from "@/legal/lib/consentimiento";

/**
 * REQ-11313: cuándo se carga Google Analytics 4. REQ-11395: separado de ga.ts (que trae los pilares del blog para el
 * content_group) para que el componente que corre en todas las páginas solo evalúe esta regla al arrancar. ga.ts la
 * reexporta: su API no cambia. Puro.
 */

/** Solo producción: los previews (pr-N…workers.dev) y localhost nunca mandan datos. */
export const HOSTS_PRODUCCION: readonly string[] = ["travelpuzzle.com.mx", "www.travelpuzzle.com.mx"];

// REQ-11313: GA se carga solo en producción y solo si el visitante pulsó «Aceptar».
// REQ-12281: nunca en el itinerario: su URL firmada abre datos del viajero y no debe llegar a terceros.
export function debeCargarGa(d: { host: string; consentimiento: Consentimiento | null; path?: string }): boolean {
  if (/itinerario(\/|%2F)|\/propuesta\b/i.test(d.path ?? "")) return false; // también en el ?volver= del login
  return HOSTS_PRODUCCION.includes(d.host.toLowerCase()) && d.consentimiento === "aceptadas";
}

// REQ-12263: las páginas cuyo enlace es la llave (reserva, lista de espera, enlaces firmados) no se miden.
export function esUrlPrivada(href: string): boolean {
  let u: URL;
  try { u = new URL(href, "https://x.invalid"); } catch { return false; }
  return /^(\/[a-z]{2})?\/(reserva|lista-de-espera)\/[^/]+/.test(u.pathname) || ["reserva", "autorizado", "token", "sig", "t"].some((p) => u.searchParams.has(p));
}
