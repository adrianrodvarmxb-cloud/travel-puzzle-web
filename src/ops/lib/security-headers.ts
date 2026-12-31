/**
 * REQ-11004 (auditoría 4-12-2026, H04): encabezados de seguridad para todas las respuestas del sitio.
 * - HSTS sin includeSubDomains: no obliga HTTPS a subdominios (p. ej. la pasarela) desde aquí.
 * - SAMEORIGIN: nadie fuera del sitio puede enmarcar /admin, /mi-cuenta ni /reserva (clickjacking).
 * - CSP solo en modo report-only: se observa antes de volverla bloqueante. REQ-11108 (reemplaza 11093): las violaciones
 *   llegan a /api/csp-report (log del Worker). Sin nonce: el HTML se cachea en el borde (REQ-11002) y un nonce cacheado
 *   no sirve, así que script-src va por dominios ('unsafe-inline' cubre los scripts en línea de Next).
 */
export const SECURITY_HEADERS: { key: string; value: string }[] = [
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=(self)" },
  { key: "Content-Security-Policy-Report-Only", value: "default-src 'self'; script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com https://www.googletagmanager.com https://connect.facebook.net https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https:; frame-src https:; frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self' https:; report-uri /api/csp-report" }, // REQ-11108, REQ-11313 (gtag.js)
];

// REQ-11004
export function securityHeaderRules(): { source: string; headers: { key: string; value: string }[] }[] {
  return [{ source: "/:path*", headers: SECURITY_HEADERS }];
}
