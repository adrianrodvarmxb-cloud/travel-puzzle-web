import type { syncHealth } from "./lib/guard-plan";

export const ALERTA_SYNC_KEY = "alerta-sync-freetour";

/**
 * REQ-078: con más de 26 h sin un sync exitoso, avisa al PO (correo y WhatsApp) una vez al día. El cron corre cada
 * minuto: la marca en KV evita un aviso por tick; sin KV no se puede deduplicar y solo queda el log.
 */
// REQ-078
export async function avisarSinSync(
  health: ReturnType<typeof syncHealth>,
  d: {
    kv: { get(k: string): Promise<string | null>; put(k: string, v: string, o?: { expirationTtl: number }): Promise<void> } | null;
    avisar: (a: { asunto: string; texto: string }) => Promise<unknown>;
    now: Date;
  },
): Promise<boolean> {
  if (!health.alert || !d.kv) return false;
  if ((await d.kv.get(ALERTA_SYNC_KEY)) !== null) return false;
  await d.kv.put(ALERTA_SYNC_KEY, d.now.toISOString(), { expirationTtl: 24 * 3600 });
  const cuanto = health.lastSuccessAt
    ? `Van ${health.hoursSinceLastSuccess} h sin un sync exitoso del catálogo (último: ${health.lastSuccessAt}).`
    : "No hay ninguna corrida exitosa registrada del sync del catálogo.";
  await d.avisar({ asunto: "Catálogo sin sync exitoso (más de 26 h)", texto: `${cuanto} El sitio sigue con el último catálogo bueno.` });
  return true;
}
