/**
 * REQ-11047 (auditoría 4-12-2026, H47; gate D1: «En el mismo KV»): el token de FREETOUR se guarda en KV para que los
 * ticks del cron (uno por minuto) lo reutilicen en lugar de hacer un /login cada vez (FREETOUR bloquea por exceso).
 */
export interface TokenStore {
  get(): Promise<{ token: string; expiresAt: number } | null>;
  put(t: { token: string; expiresAt: number }): Promise<void>;
}

export const TOKEN_KEY = "freetour:token";
/** Margen: con menos de 5 min de vida se pide otro. */
export const TOKEN_MARGIN_MS = 5 * 60 * 1000;

interface KvText { get(key: string): Promise<string | null>; put(key: string, value: string, opts?: { expirationTtl: number }): Promise<void> }

// REQ-11047
export function kvTokenStore(kv: KvText): TokenStore {
  return {
    async get() {
      const raw = await kv.get(TOKEN_KEY);
      return raw ? (JSON.parse(raw) as { token: string; expiresAt: number }) : null;
    },
    async put(t) {
      await kv.put(TOKEN_KEY, JSON.stringify(t), { expirationTtl: 3600 });
    },
  };
}
