// REQ-11005 (auditoría H05): tras 5 contraseñas fallidas la cuenta del equipo queda bloqueada 15 min.
import { claveDeIp } from "@/ops/lib/limite-post";
export type LockStore = { get(k: string): Promise<string | null>; put(k: string, v: string, o?: { expirationTtl: number }): Promise<void> };

export const MAX_FAILURES = 5;
export const MAX_POR_CUENTA = 50;
export const LOCK_SEC = 15 * 60;

// shortcut: el conteo en curso vive en cada isolate; el tope por IP acota el resto. Pasar a D1 si hay ataques repartidos.
const enCurso = new Map<string, number>();

/** Compara la contraseña solo si no hay bloqueo; cuenta los fallos y los borra al acertar. */
// REQ-12267 (F58): se bloquea cuenta+IP, para que un tercero no deje fuera al dueño; la cuenta sola tiene un tope más alto.
// shortcut: KV tarda hasta 60 s en verse en otros centros de datos; el tope por IP (limite-post.ts) cubre ese hueco. Pasar a D1 si hay ataques repartidos.
export async function checkWithLock(email: string, store: LockStore | null, compare: () => Promise<boolean>, ip?: string | null): Promise<boolean> {
  const cuenta = `login-fallos:${email.trim().toLowerCase()}`;
  const topes: [string, number][] = ip ? [[`${cuenta}|${claveDeIp(ip)}`, MAX_FAILURES], [cuenta, MAX_POR_CUENTA]] : [[cuenta, MAX_FAILURES]];
  // REQ-12262: los intentos en curso cuentan desde antes de comparar, para que una ráfaga en paralelo no pase el tope.
  const antes = topes.map(([k]) => enCurso.get(k) ?? 0);
  topes.forEach(([k], i) => enCurso.set(k, antes[i] + 1));
  try {
    const fallos = await Promise.all(topes.map(async ([k]) => Number(await store?.get(k).catch(() => null)) || 0));
    if (topes.some(([, max], i) => fallos[i] + antes[i] >= max)) return false;
    const ok = await compare();
    await Promise.all(topes.map(async ([k], i) => {
      if (!ok || fallos[i]) await store?.put(k, String(ok ? 0 : fallos[i] + 1), { expirationTtl: LOCK_SEC }).catch((e) => console.error("[login] no se guardó el intento", e));
    }));
    return ok;
  } finally {
    for (const [k] of topes) {
      const n = (enCurso.get(k) ?? 1) - 1;
      if (n > 0) enCurso.set(k, n); else enCurso.delete(k);
    }
  }
}
