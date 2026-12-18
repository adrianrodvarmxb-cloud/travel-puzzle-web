/**
 * REQ-11517: los pasos secundarios del cron de sync (salidas, taxonomía) devuelven `{ error }` en vez de lanzar, para no
 * tumbar el sync. Esta función los junta para que la respuesta no diga `success: true` cuando alguno falló.
 */
// REQ-11517
export function fallasSecundarias(pasos: Record<string, unknown>): string[] {
  const fallas: string[] = [];
  for (const [nombre, valor] of Object.entries(pasos)) {
    const error = (valor as { error?: unknown } | null)?.error;
    if (typeof valor === "object" && valor !== null && typeof error === "string") fallas.push(`${nombre}: ${error}`);
  }
  return fallas;
}
