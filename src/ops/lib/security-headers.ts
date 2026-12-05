/**
 * REQ-11004 (auditoría 4-12-2026, H04): encabezados de seguridad para todas las respuestas del sitio.
 * - HSTS sin includeSubDomains: no obliga HTTPS a subdominios (p. ej. la pasarela) desde aquí.
 * - SAMEORIGIN: nadie fuera del sitio puede enmarcar /admin, /mi-cuenta ni /reserva (clickjacking).
 * - CSP solo en modo report-only: se observa en consola antes de volverla bloqueante.
 */
export const SECURITY_HEADERS: { key: string; value: string }[] = [
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=(self)" },
  { key: "Content-Security-Policy-Report-Only", value: "frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self' https:" },
];

// REQ-11004
export function securityHeaderRules(): { source: string; headers: { key: string; value: string }[] }[] {
  return [{ source: "/:path*", headers: SECURITY_HEADERS }];
}
