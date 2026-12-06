// REQ-3318 (gates B y C, docs/gates-cache-html.md): qué respuestas puede guardar el borde de Cloudflare.
// Se usa `Cloudflare-CDN-Cache-Control` porque Next reescribe `Cache-Control` a `private, no-store` en las
// páginas dinámicas; el navegador no guarda nada, solo el borde.

/** Gate B: 5 minutos en el borde, renovación en segundo plano hasta 1 día. */
export const EDGE_CACHE_VALUE = 'public, s-maxage=300, stale-while-revalidate=86400';
export const EDGE_CACHE_HEADER = 'Cloudflare-CDN-Cache-Control';

/** Gate C: siempre fuera. `/events` y `/arma-tu-viaje` son el paso de reserva y el carrito (en vivo / personales). */
const PRIVATE_PREFIXES = ['/admin', '/api', '/mi-cuenta', '/reserva', '/login', '/signup', '/bookings', '/profile', '/dashboard', '/events', '/arma-tu-viaje', '/viajes/gracias'];

const SESSION_COOKIES = ['authjs.session-token', '__Secure-authjs.session-token', 'next-auth.session-token', '__Secure-next-auth.session-token'];

export function hasSessionCookie(cookieNames: string[]): boolean {
  // Auth.js parte la cookie grande en `.0`, `.1`…
  return cookieNames.some((n) => SESSION_COOKIES.some((s) => n === s || n.startsWith(`${s}.`)));
}

/** REQ-11016: única ruta de /api guardable (sugerencias del buscador: iguales para todos, 1.2–4.8 s sin caché). */
const CACHEABLE_API = ['/api/search/suggest'];

function isPrivatePath(pathname: string): boolean {
  if (CACHEABLE_API.includes(pathname)) return false; // REQ-11016
  return PRIVATE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Valor del encabezado para el borde, o null si esta petición no se debe guardar. */
export function edgeCacheHeader(r: { method: string; pathname: string; cookieNames: string[] }): string | null {
  if (r.method !== 'GET' && r.method !== 'HEAD') return null;
  if (isPrivatePath(r.pathname) || hasSessionCookie(r.cookieNames)) return null;
  return EDGE_CACHE_VALUE;
}

/**
 * REQ-3318: solo una respuesta 200 puede quedarse con el encabezado del borde. El plan gratis de
 * Cloudflare no permite TTL por código de estado en la Cache Rule, así que un 5xx (o un 404/redirección)
 * nunca debe llegar al borde marcado como guardable.
 */
export function stripEdgeCacheUnlessOk(res: Response): Response {
  if (res.status === 200 || !res.headers.has(EDGE_CACHE_HEADER)) return res;
  const out = new Response(res.body, res);
  out.headers.delete(EDGE_CACHE_HEADER);
  return out;
}
