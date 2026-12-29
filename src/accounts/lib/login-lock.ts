// REQ-11005 (auditoría H05): tras 5 contraseñas fallidas la cuenta del equipo queda bloqueada 15 min.
export type LockStore = { get(k: string): Promise<string | null>; put(k: string, v: string, o?: { expirationTtl: number }): Promise<void> };

export const MAX_FAILURES = 5;
export const LOCK_SEC = 15 * 60;

// shortcut: el conteo en curso vive en cada isolate; el tope por IP acota el resto. Pasar a D1 si hay ataques repartidos.
const enCurso = new Map<string, number>();

/** Compara la contraseña solo si la cuenta no está bloqueada; cuenta los fallos y los borra al acertar. */
// shortcut: KV tarda hasta 60 s en verse en otros centros de datos; el tope por IP (limite-post.ts) cubre ese hueco. Pasar a D1 si hay ataques repartidos.
export async function checkWithLock(email: string, store: LockStore | null, compare: () => Promise<boolean>): Promise<boolean> {
  const key = `login-fallos:${email.trim().toLowerCase()}`;
  // REQ-12262: los intentos en curso cuentan desde antes de comparar, para que una ráfaga en paralelo no pase el tope.
  const antes = enCurso.get(key) ?? 0;
  enCurso.set(key, antes + 1);
  try {
    const failures = Number(await store?.get(key).catch(() => null)) || 0;
    if (failures + antes >= MAX_FAILURES) return false;
    const ok = await compare();
    if (!ok || failures) await store?.put(key, String(ok ? 0 : failures + 1), { expirationTtl: LOCK_SEC }).catch((e) => console.error("[login] no se guardó el intento", e));
    return ok;
  } finally {
    const n = (enCurso.get(key) ?? 1) - 1;
    if (n > 0) enCurso.set(key, n); else enCurso.delete(key);
  }
}
