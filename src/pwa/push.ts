/** I/O · REQ-12520: manda el aviso a los teléfonos suscritos con ese correo. Nunca lanza: el correo ya salió. */
import { cabeceraVapid, llaveVapid, type TipoAviso } from "./lib/push";

export interface PushDb {
  prepare(sql: string): { bind(...v: unknown[]): { run(): Promise<unknown>; all<T = unknown>(): Promise<{ results?: T[] }>; first<T = unknown>(): Promise<T | null> } };
}
export interface PushDeps { db: PushDb; jwk: string | undefined; fetch(url: string, init: RequestInit): Promise<{ status: number }> }

export const correoPush = (email: string) => email.trim().toLowerCase();

async function depsReales(): Promise<PushDeps> {
  const { getD1 } = await import("@/lib/prisma");
  return { db: getD1() as unknown as PushDb, jwk: process.env.VAPID_JWK, fetch: (u, i) => fetch(u, i) };
}

// REQ-12520
export async function avisarPush(email: string, tipo: TipoAviso, deps?: PushDeps): Promise<void> {
  try {
    if (!deps && !process.env.VAPID_JWK) return; // apagado hasta que exista la llave
    const d = deps ?? (await depsReales());
    const llave = llaveVapid(d.jwk);
    if (!llave) return;
    const filas = (await d.db.prepare(`SELECT "endpoint" FROM "PushSubscription" WHERE "email" = ? LIMIT 10`).bind(correoPush(email)).all<{ endpoint: string }>()).results ?? [];
    for (const { endpoint } of filas) {
      await d.db.prepare(`UPDATE "PushSubscription" SET "tipo" = ? WHERE "endpoint" = ?`).bind(tipo, endpoint).run();
      const r = await d.fetch(endpoint, { method: "POST", headers: { Authorization: await cabeceraVapid(llave, endpoint, Date.now()), TTL: "86400", Urgency: "normal", "Content-Length": "0" } });
      if (r.status === 404 || r.status === 410) await d.db.prepare(`DELETE FROM "PushSubscription" WHERE "endpoint" = ?`).bind(endpoint).run();
      else if (r.status >= 300) console.error(`[push] ${tipo}: el servicio respondió ${r.status}`);
    }
  } catch (e) {
    console.error("[push]", (e as Error).message);
  }
}
