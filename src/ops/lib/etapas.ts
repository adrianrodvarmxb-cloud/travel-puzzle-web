/** REQ-11054: corre una etapa de un cron; si lanza, anota `{ etapa, error }` y devuelve null para que sigan las demás. */
// REQ-11054
export async function correrEtapa<T>(etapa: string, fn: () => Promise<T>, errores: { etapa: string; error: string }[]): Promise<T | null> {
  try {
    return await fn();
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    errores.push({ etapa, error });
    console.error(`[cron] etapa ${etapa} falló: ${error}`);
    return null;
  }
}
