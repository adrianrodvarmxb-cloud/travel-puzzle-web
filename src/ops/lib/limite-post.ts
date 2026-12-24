// REQ-11005 (auditoría H05): tope de POST por IP y ruta, con el binding ratelimits de Cloudflare (sin panel ni llaves).
export type RateLimiter = { limit(o: { key: string }): Promise<{ success: boolean }> };

const MCP = "/api/mcp"; // REQ-11742
const LIMITED = new Set([
  "/api/freetour/booking", "/api/viajes/solicitud", "/api/tangol/compra", "/api/bigbus/compra", "/api/reserva/mila", // REQ-11767
  "/api/contacto", "/api/encuesta", MCP, "/api/lista-espera", "/api/client-error",
  "/api/cuenta/enlace", "/api/admin/contrasena", "/api/admin/contrasena/enlace",
  "/api/auth/callback/credentials", "/api/auth/callback/enlace",
]);

const MESSAGE: Record<string, string> = {
  es: "Demasiados intentos. Espera un minuto y vuelve a intentarlo.",
  en: "Too many attempts. Wait a minute and try again.",
  pt: "Muitas tentativas. Aguarde um minuto e tente de novo.",
  fr: "Trop de tentatives. Attendez une minute et réessayez.",
  de: "Zu viele Versuche. Warte eine Minute und versuche es erneut.",
  it: "Troppi tentativi. Aspetta un minuto e riprova.",
};

const messageFor = (referer: string | null) => MESSAGE[/^https?:\/\/[^/]+\/([a-z]{2})(?:[/?#]|$)/.exec(referer ?? "")?.[1] ?? "es"] ?? MESSAGE.es;

// REQ-11005: 429 si la IP pasó el tope; null si la petición sigue. Si el contador falla, la petición sigue.
export async function limitPost(request: Request, limiter: RateLimiter | undefined): Promise<Response | null> {
  if (!limiter || request.method !== "POST") return null;
  const { pathname, origin } = new URL(request.url);
  const path = pathname.replace(/\/+$/, "");
  const ip = request.headers.get("cf-connecting-ip");
  if (!ip || !LIMITED.has(path)) return null;
  // REQ-11742: ChatGPT y Claude llegan por pocas IP compartidas. Con el mismo contador, una llave por cada 5 s = 10 cada 5 s, 120 por minuto.
  // shortcut: tope por IP del asistente, no por usuario; pasar a un binding propio si el uso real llega a 429.
  const turno = path === MCP ? `:${Math.floor(Date.now() / 5000) % 12}` : "";
  try {
    if ((await limiter.limit({ key: `${path}:${ip}${turno}` })).success) return null;
  } catch (e) {
    console.error("[limite] contador no disponible; la petición sigue", e);
    return null;
  }
  // `url` la necesita signIn() de next-auth, que lee el error de ahí.
  return Response.json({ error: messageFor(request.headers.get("referer")), ...(path === MCP ? {} : { url: `${origin}/admin/entrar?error=demasiados` }) }, { status: 429, headers: { "retry-after": "60" } });
}
