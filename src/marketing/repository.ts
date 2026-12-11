// I/O · preferencias de recomendaciones por correo en D1 (migrations/0039_marketing_preference.sql).
// REQ-11202 / REQ-11203 / REQ-11204. Recibe la base por parámetro; las reglas viven en ./lib/consent (puras).
// El correo nunca se guarda: la llave es su SHA-256 en minúsculas (como la lista «No publicidad», REQ-267).
import { normalizeEmail, sha256Hex } from "@/notifications/lib/opt-out";
import { isUnsubscribeToken, newUnsubscribeToken } from "./lib/consent";

export interface Db {
  all<T>(sql: string, ...params: unknown[]): Promise<T[]>;
  run(sql: string, ...params: unknown[]): Promise<void>;
}

export interface StoredPref { consentAt: string | null; optOutAt: string | null; token: string }

const hashOf = (email: string) => sha256Hex(normalizeEmail(email));

// REQ-11202
export function createMarketingRepo(db: Db, deps: { newToken?: () => string; log?: (m: string) => void } = {}) {
  const newToken = deps.newToken ?? (() => newUnsubscribeToken());
  const log = deps.log ?? (() => {});
  return {
    /** Preferencia de ese correo; sin fila o si la base falla (p. ej. sin la migración), null: falla cerrada. */
    async get(email: string): Promise<StoredPref | null> {
      try {
        const [row] = await db.all<StoredPref>(`SELECT "consentAt", "optOutAt", "token" FROM "MarketingPreference" WHERE "emailHash" = ?`, await hashOf(email));
        return row ? { consentAt: row.consentAt ?? null, optOutAt: row.optOutAt ?? null, token: row.token } : null;
      } catch (e) {
        log(`[marketing] no se leyó la preferencia: ${(e as Error).message}`);
        return null;
      }
    },
    /** Registra (o renueva) el consentimiento con fecha, versión y método; una baja anterior queda sin efecto. Conserva el token. */
    async recordConsent(email: string, c: { version: string; method: string; now: string }): Promise<void> {
      await db.run(
        `INSERT INTO "MarketingPreference" ("emailHash", "consentAt", "consentVersion", "consentMethod", "optOutAt", "token", "updatedAt")
         VALUES (?, ?, ?, ?, NULL, ?, ?)
         ON CONFLICT("emailHash") DO UPDATE SET "consentAt" = excluded."consentAt", "consentVersion" = excluded."consentVersion",
           "consentMethod" = excluded."consentMethod", "optOutAt" = NULL, "updatedAt" = excluded."updatedAt"`,
        await hashOf(email), c.now, c.version, c.method, newToken(), c.now,
      );
    },
    /** REQ-11203: baja en un clic. true si el token existe (idempotente: la primera fecha se conserva). */
    async optOut(token: string, now: string): Promise<boolean> {
      if (!isUnsubscribeToken(token)) return false;
      const [row] = await db.all<{ token: string }>(`SELECT "token" FROM "MarketingPreference" WHERE "token" = ?`, token);
      if (!row) return false;
      await db.run(`UPDATE "MarketingPreference" SET "optOutAt" = COALESCE("optOutAt", ?), "updatedAt" = ? WHERE "token" = ?`, now, now, token);
      return true;
    },
  };
}
export type MarketingRepo = ReturnType<typeof createMarketingRepo>;
