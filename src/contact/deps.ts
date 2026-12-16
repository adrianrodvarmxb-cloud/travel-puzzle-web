/** Dependencias reales del formulario de contacto (Resend). Las rutas solo arman esto y llaman al dominio. */
import type { ContactDeps } from "./send";
import { ACUSE_CONTACTO_ON } from "./lib/acuse";

export async function contactDeps(env: Record<string, string | undefined>, enabled: boolean): Promise<ContactDeps> {
  const { sendEmail } = await import("@/notifications/resend");
  const apiKey = env.RESEND_API_KEY ?? "";
  return {
    // Sin llave de Resend o sin remitente no hay envío: la ruta responde «no disponible» y la página ofrece WhatsApp.
    enabled: enabled && !!apiKey && !!env.EMAIL_FROM,
    teamInbox: (env.EMAIL_REPLY_TO ?? "").trim(),
    send: (m) => sendEmail({ apiKey, fetch }, { ...m, from: env.EMAIL_FROM ?? "" }),
    log: (line) => console.error(line),
    // REQ-11246: acuse al viajero con el botón de WhatsApp con Mila.
    acuse: ACUSE_CONTACTO_ON
      ? { whatsapp: env.WHATSAPP_NUMBER, logoUrl: `${(env.SITE_URL ?? "https://travelpuzzle.com.mx").replace(/\/+$/, "")}/brand/logo-tp-oscuro.png` }
      : undefined,
  };
}
