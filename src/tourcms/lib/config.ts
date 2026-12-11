/**
 * REQ-11174 · Configuración de TourCMS (Palisis) para Extime Travel.
 * Extime vende por API a través de TourCMS: Travel Puzzle se registra como agente («Marketplace Agent») y
 * Extime conecta nuestra cuenta a su canal cuando Palisis valida la integración (correo de Palisis, 9 dic 2026).
 * Apagado por omisión: solo "true" en EXTIME_TOURCMS_ENABLED la enciende, y además hacen falta el Agent ID,
 * la clave privada (secreto en Cloudflare, nunca en el repo ni en el chat) y el canal. Con null no se llama a TourCMS. Puro.
 */
export const TOURCMS_BASE_URL = "https://api.tourcms.com";

/** Canal del operador de prueba que da Palisis (productos 107, 108, 48 y 75). */
export const TOURCMS_TEST_CHANNEL_ID = 3930;

export interface TourcmsConfig {
  baseUrl: string;
  /** Agent ID (Marketplace ID) que da TourCMS al registrarnos como agente. */
  agentId: number;
  /** Clave privada de la API. Solo vive en el secreto TOURCMS_API_KEY. */
  apiKey: string;
  /** Canal de Extime en TourCMS (o el 3930 de pruebas). */
  channelId: number;
}

export interface TourcmsEnv {
  EXTIME_TOURCMS_ENABLED?: string;
  TOURCMS_AGENT_ID?: string;
  TOURCMS_API_KEY?: string;
  EXTIME_TOURCMS_CHANNEL_ID?: string;
  TOURCMS_BASE_URL?: string;
}

function positiveInt(value: string | undefined): number | null {
  if (!value || !/^\d+$/.test(value.trim())) return null;
  const n = Number(value.trim());
  return n > 0 ? n : null;
}

// REQ-11174
export function tourcmsConfig(env: TourcmsEnv): TourcmsConfig | null {
  if (env.EXTIME_TOURCMS_ENABLED !== "true") return null;
  const agentId = positiveInt(env.TOURCMS_AGENT_ID);
  const channelId = positiveInt(env.EXTIME_TOURCMS_CHANNEL_ID);
  const apiKey = env.TOURCMS_API_KEY?.trim();
  if (!agentId || !channelId || !apiKey) return null;
  return { baseUrl: env.TOURCMS_BASE_URL?.trim() || TOURCMS_BASE_URL, agentId, apiKey, channelId };
}
