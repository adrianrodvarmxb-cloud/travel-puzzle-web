/** REQ-11094: la sesión ADMIN solo vale para moderar si la petición viene del propio sitio (Origin exacto, no subdominios). */
// REQ-11094
export function origenPropio(origin: string | null, siteUrl: string): boolean {
  try { return !!origin && new URL(origin).origin === new URL(siteUrl).origin; } catch { return false; }
}
