// REQ-12262: tope por clave (correo, reserva) en el KV que ya hay, para lo que el tope por IP no cubre.
export type TopeKv = { get(k: string): Promise<string | null>; put(k: string, v: string, o?: { expirationTtl: number }): Promise<void> };

const DIA_SEG = 86_400;

/** false si la clave ya llegó a `max` en la ventana (se renueva con cada uso). Sin KV o si falla, deja pasar. */
// shortcut: KV no es atómico; las ráfagas en paralelo las frena el tope por IP. Pasar a D1 si se abusa.
export async function dentroDelTope(kv: TopeKv | null | undefined, clave: string, max: number, segundos = DIA_SEG): Promise<boolean> {
  if (!kv) return true;
  const k = `tope:${clave.trim().toLowerCase()}`;
  const usados = Number(await kv.get(k).catch(() => null)) || 0;
  if (usados >= max) return false;
  await kv.put(k, String(usados + 1), { expirationTtl: segundos }).catch((e) => console.error("[tope] no se guardó", e));
  return true;
}
