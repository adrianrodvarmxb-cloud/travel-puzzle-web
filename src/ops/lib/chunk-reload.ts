/** REQ-11934: tras un despliegue, una página vieja pide archivos que ya no existen; se recarga sola una vez. */
const CHUNK = /ChunkLoadError|Loading (CSS )?chunk|dynamically imported module|Importing a module script failed/i;
export const RELOAD_KEY = 'tp_chunk_reload';

// REQ-11934: una vez por minuto como máximo, para no entrar en bucle.
export const shouldReload = (error: { name?: string; message?: string }, last: string | null, now: number): boolean =>
  CHUNK.test(`${error.name ?? ''} ${error.message ?? ''}`) && now - Number(last ?? 0) > 60_000;

// REQ-11934
export function reloadOnChunkError(error: Error): void {
  try {
    if (!shouldReload(error, sessionStorage.getItem(RELOAD_KEY), Date.now())) return;
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
    window.location.reload();
  } catch { /* sin sessionStorage: se queda la pantalla con «Reintentar» */ }
}
