/**
 * REQ-11697: dependencias reales del correo del cliente del formulario (D1, Mila por el puente de avisos, Resend, aviso al PO).
 * Sin variables nuevas: MILA_AVISOS_URL + MILA_AVISOS_SECRET (los mismos de los avisos de reserva) y RESEND_API_KEY.
 */
import { dentroDelTope } from "@/ops/lib/tope";
import { cacheKvText } from "@/cache/kv-binding";
import { TOPE_DIARIO } from "./lib/correo-cliente";
import type { CorreoClienteDeps } from "./correo-cliente";
import { CORREO_CLIENTE_ON } from "./lib/correo-cliente";

const TIEMPO_MILA_MS = 25_000;

/** REQ-11697: origen https de MILA_AVISOS_URL + /api/avisos/correo-cliente; null si no hay. */
// REQ-11697
export function urlCorreoCliente(milaAvisosUrl: string | undefined): string | null {
  try {
    const u = new URL(milaAvisosUrl ?? "");
    return u.protocol === "https:" ? `${u.origin}/api/avisos/correo-cliente` : null;
  } catch { return null; }
}

// REQ-11697
export async function correoClienteDeps(env: Record<string, string | undefined>, avisar: CorreoClienteDeps["avisar"]): Promise<CorreoClienteDeps> {
  const [{ createSeguimientoRepo }, { seguimientoDb }, { sendEmail }] = await Promise.all([import("./seguimiento"), import("./deps"), import("@/notifications/resend")]);
  const url = urlCorreoCliente(env.MILA_AVISOS_URL);
  const apiKey = env.RESEND_API_KEY ?? "";
  return {
    enabled: CORREO_CLIENTE_ON && !!url && !!env.MILA_AVISOS_SECRET && !!apiKey,
    permitirRemitente: async (email) => (await dentroDelTope(cacheKvText(), `correo-cliente:${email}`, TOPE_DIARIO)) && dentroDelTope(cacheKvText(), "correo-cliente:total", 200), // REQ-12267
    repo: createSeguimientoRepo(await seguimientoDb()),
    pedirAMila: async (c) => {
      const r = await fetch(url!, { method: "POST", headers: { authorization: `Bearer ${env.MILA_AVISOS_SECRET ?? ""}`, "content-type": "application/json" },
        body: JSON.stringify({ negocio: "travel-puzzle", ...c }), signal: AbortSignal.timeout(TIEMPO_MILA_MS) });
      if (!r.ok) throw new Error(`Mila ${r.status}`);
      const j = (await r.json()) as { respuesta?: string };
      return { respuesta: String(j.respuesta ?? "") };
    },
    send: (m) => sendEmail({ apiKey, fetch }, m),
    avisar,
    now: () => new Date(),
    whatsapp: env.WHATSAPP_NUMBER,
    logoUrl: `${(env.SITE_URL ?? "https://travelpuzzle.com.mx").replace(/\/+$/, "")}/brand/logo-tp-oscuro.png`,
    log: (l) => console.error(l),
  };
}
