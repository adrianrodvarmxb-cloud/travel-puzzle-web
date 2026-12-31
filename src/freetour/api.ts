import type { FreetourConfig } from "./lib/hosts";
import { TOKEN_MARGIN_MS, type TokenStore } from "./lib/token-store";

/** Error con el status y el código reales que devuelve Freetour. */
export class FreetourError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly errorCode: number | null,
    /** REQ-077: cabecera Retry-After (429), para que el sync espere lo que pide la API. */
    readonly retryAfter: string | null = null,
    /** REQ-077: el fallo fue en /login (no se reintenta en bucle: la API bloquea la cuenta). */
    readonly login = false
  ) {
    super(message);
    this.name = "FreetourError";
  }
}

interface Deps {
  config: FreetourConfig;
  fetch: typeof fetch;
  /** Reloj inyectable para las pruebas. */
  now?: () => number;
  /** REQ-11047: token compartido entre ticks (KV). Opcional: sin él, el token vive solo en esta instancia. */
  tokenStore?: TokenStore;
}

export type ApiVersion = "2.0" | "2.1";

/** Cambia .../partnersAPI/v.2.0 por la versión pedida, en el mismo host. */
export function withVersion(baseUrl: string, version: ApiVersion): string {
  return baseUrl.replace(/\/v\.2\.\d+$/, `/v.${version}`);
}

/** REQ-11046: tope de cada llamada del sync (una petición colgada ya no deja el paso abierto). */
export const FREETOUR_TIMEOUT_MS = 30_000;

// El token dura 1 hora; se renueva a los 50 minutos.
const TOKEN_TTL_MS = 50 * 60 * 1000;

/**
 * Cliente mínimo de la API de Freetour. Recibe config y fetch por parámetro
 * (inyección), así se prueba sin red y el login siempre va al mismo host.
 */
export function createFreetourApi({ config, fetch: fetchImpl, now = Date.now, tokenStore }: Deps) {
  let token: string | null = null;
  let expiresAt = 0;

  async function parse(res: Response, isLogin = false) {
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      const data = body?.data ?? {};
      const retryAfter = res.headers?.get?.("retry-after") ?? null;
      throw new FreetourError(data.errorMessage ?? `Freetour respondió ${res.status}`, res.status, data.errorCode ?? null, retryAfter, isLogin);
    }
    return body;
  }

  /** REQ-11046: tope de tiempo; si vence (o falla la red) es status 0 para que `planRetry` reintente con espera. */
  // REQ-11046
  async function call(url: string, init: RequestInit, isLogin = false): Promise<Response> {
    try {
      return await fetchImpl(url, { ...init, signal: AbortSignal.timeout(FREETOUR_TIMEOUT_MS) });
    } catch (e) {
      const name = (e as { name?: string })?.name;
      throw new FreetourError(name === "TimeoutError" || name === "AbortError" ? "FREETOUR no respondió a tiempo" : `Error de red: ${(e as Error)?.message ?? e}`, 0, null, null, isLogin);
    }
  }

  async function login(): Promise<string> {
    if (token && now() < expiresAt) return token;
    // REQ-11047: primero el token guardado por otro tick, si le quedan más de 5 min; si el almacén falla, se sigue.
    if (tokenStore) {
      const saved = await tokenStore.get().catch(() => null);
      if (saved && saved.expiresAt - now() > TOKEN_MARGIN_MS) {
        token = saved.token;
        expiresAt = saved.expiresAt;
        return token;
      }
    }
    console.log("[freetour] login"); // REQ-11047: cada /login real queda contado en los registros del Worker (meta ≤ 30 al día)
    const res = await call(`${config.baseUrl}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: config.email, password: config.password }),
    }, true);
    const body = await parse(res, true);
    token = body.data.token.accessToken as string;
    expiresAt = now() + TOKEN_TTL_MS;
    await tokenStore?.put({ token, expiresAt }).catch(() => undefined); // REQ-11047
    return token;
  }

  async function request(method: "GET" | "POST", path: string, payload?: unknown, version: ApiVersion = "2.0") {
    const accessToken = await login();
    const res = await call(`${withVersion(config.baseUrl, version)}${path}`, {
      method,
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: payload === undefined ? undefined : JSON.stringify(payload),
    });
    return parse(res);
  }

  return {
    environment: config.environment,
    /** version "2.1" solo para lo que existe ahí con más datos (p. ej. reseñas paginadas). */
    get: (path: string, opts: { version?: ApiVersion } = {}) => request("GET", path, undefined, opts.version),
    post: (path: string, payload: unknown) => request("POST", path, payload),
  };
}

export type FreetourApi = ReturnType<typeof createFreetourApi>;
