import type { Consentimiento } from "@/legal/lib/consentimiento";
import { pillarForPath } from "@/blog/lib/related";

/**
 * REQ-11313: Google Analytics 4 de Travel Puzzle (propiedad travelpuzzle.com.mx, flujo web 16532889176). El ID de
 * medición es público (va en el HTML de cualquier sitio que usa GA), por eso vive en código y no en una variable del
 * Worker (tope de 128, ver cloudflare-worker-limites).
 */
export const GA_MEASUREMENT_ID = "G-S37E5NNXWQ";

/** Solo producción: los previews (pr-N…workers.dev) y localhost nunca mandan datos. */
export const HOSTS_PRODUCCION: readonly string[] = ["travelpuzzle.com.mx", "www.travelpuzzle.com.mx"];

// REQ-11313: GA se carga solo en producción y solo si el visitante pulsó «Aceptar».
export function debeCargarGa(d: { host: string; consentimiento: Consentimiento | null }): boolean {
  return HOSTS_PRODUCCION.includes(d.host.toLowerCase()) && d.consentimiento === "aceptadas";
}

// REQ-11313 (skill topic cluster §8): content_group = pilar del destino (/destinos/{pais}[/{ciudad}]); si no hay, "otros".
export function grupoContenido(path: string): string {
  const m = /^\/destinos\/([^/?#]+)(?:\/([^/?#]+))?/.exec(path);
  if (!m) return path.startsWith("/blog") ? "blog" : "otros";
  const ciudad = m[2] ? pillarForPath(`/destinos/${m[1]}/${m[2]}`) : null;
  return (ciudad ?? pillarForPath(`/destinos/${m[1]}`))?.slug ?? "otros";
}

// REQ-11313: sin señales de Google ni personalización de anuncios (lo que promete /cookies).
export function configGa(path: string): Record<string, unknown> {
  return { allow_google_signals: false, allow_ad_personalization_signals: false, content_group: grupoContenido(path) };
}

/** Consentimiento de Google (modo v2): publicidad siempre negada; analítica concedida solo porque ya aceptó. */
export const CONSENTIMIENTO_GOOGLE = {
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
  analytics_storage: "granted",
} as const;

// REQ-11313: al retirar el consentimiento se borran las cookies de GA (_ga y _ga_<ID>), nunca las necesarias.
export function cookiesGaABorrar(nombres: string[]): string[] {
  return nombres.filter((n) => n === "_ga" || n.startsWith("_ga_"));
}
