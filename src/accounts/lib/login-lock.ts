// REQ-11005 (auditoría H05): tras 5 contraseñas fallidas la cuenta del equipo queda bloqueada 15 min.
export type LockStore = { get(k: string): Promise<string | null>; put(k: string, v: string, o?: { expirationTtl: number }): Promise<void> };

export const MAX_FAILURES = 5;
export const LOCK_SEC = 15 * 60;

/** Compara la contraseña solo si la cuenta no está bloqueada; cuenta los fallos y los borra al acertar. */
// shortcut: KV tarda hasta 60 s en verse en otros centros de datos; el tope por IP (limite-post.ts) cubre ese hueco. Pasar a D1 si hay ataques repartidos.
export async function checkWithLock(email: string, store: LockStore | null, compare: () => Promise<boolean>): Promise<boolean> {
  const key = `login-fallos:${email.trim().toLowerCase()}`;
  const failures = Number(await store?.get(key).catch(() => null)) || 0;
  if (failures >= MAX_FAILURES) return false;
  const ok = await compare();
  if (!ok || failures) await store?.put(key, String(ok ? 0 : failures + 1), { expirationTtl: LOCK_SEC }).catch((e) => console.error("[login] no se guardó el intento", e));
  return ok;
}
