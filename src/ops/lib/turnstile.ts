// REQ-12472 (PO, 31-12-2026, tarjeta «Sí, invisible»): Turnstile en los formularios públicos.
// Apagado mientras falte la llave pública (abajo) o el secreto TURNSTILE_SECRET_KEY del Worker.

/** Llave pública del widget de Cloudflare (no es secreto). Vacía = apagado. Widget «Travel Puzzle» (Managed, travelpuzzle.com.mx). */
export const TURNSTILE_SITE_KEY: string = '0x4AAAAAAHLMKgOaI1tcf9OW';

export const RUTAS_TURNSTILE = ['/api/contacto', '/api/lista-espera', '/api/cuenta/enlace', '/api/arma-tu-viaje/autorizar'];

const AVISO: Record<string, string> = {
  es: 'No pudimos comprobar que eres una persona. Recarga la página e inténtalo de nuevo.',
  en: 'We could not verify you are a person. Reload the page and try again.',
  pt: 'Não conseguimos verificar que você é uma pessoa. Recarregue a página e tente de novo.',
  fr: 'Impossible de vérifier que vous êtes une personne. Rechargez la page et réessayez.',
  de: 'Wir konnten nicht prüfen, ob Sie ein Mensch sind. Laden Sie die Seite neu und versuchen Sie es erneut.',
  it: 'Non siamo riusciti a verificare che sei una persona. Ricarica la pagina e riprova.',
};

export async function bloqueoTurnstile(
  request: Request,
  { secret, siteKey = TURNSTILE_SITE_KEY }: { secret: string | undefined; siteKey?: string },
  pedir: typeof fetch = fetch,
): Promise<Response | null> {
  if (!secret || !siteKey || request.method !== 'POST') return null;
  if (!RUTAS_TURNSTILE.includes(new URL(request.url).pathname.replace(/\/+$/, ''))) return null;
  const token = request.headers.get('cf-turnstile-response');
  if (token) {
    try {
      const r = await pedir('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body: new URLSearchParams({ secret, response: token, remoteip: request.headers.get('cf-connecting-ip') ?? '' }),
      });
      if (((await r.json()) as { success?: boolean }).success) return null;
    } catch (e) {
      console.error('[turnstile] sin respuesta de Cloudflare; la petición sigue', e); // el tope por IP sigue puesto
      return null;
    }
  }
  const idioma = /^https?:\/\/[^/]+\/([a-z]{2})(?:[/?#]|$)/.exec(request.headers.get('referer') ?? '')?.[1] ?? 'es';
  return Response.json({ error: AVISO[idioma] ?? AVISO.es }, { status: 403 });
}
