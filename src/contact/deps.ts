/** Dependencias reales del formulario de contacto (Resend). Las rutas solo arman esto y llaman al dominio. */
import type { ContactDeps } from "./send";
import { dentroDelTope } from "@/ops/lib/tope";
import { cacheKvText } from "@/cache/kv-binding";
import { ACUSE_CONTACTO_ON } from "./lib/acuse";
import { RECORDATORIO_CONTACTO_ON, codigoLead } from "./lib/seguimiento";

export async function contactDeps(env: Record<string, string | undefined>, enabled: boolean): Promise<ContactDeps> {
  const { sendEmail } = await import("@/notifications/resend");
  const apiKey = env.RESEND_API_KEY ?? "";
  return {
    // Sin llave de Resend o sin remitente no hay envío: la ruta responde «no disponible» y la página ofrece WhatsApp.
    enabled: enabled && !!apiKey && !!env.EMAIL_FROM,
    teamInbox: (env.EMAIL_REPLY_TO ?? "").trim(),
    // REQ-11689: los correos de Mila traen su remitente (comercial@); el aviso al equipo sigue con EMAIL_FROM.
    send: (m) => sendEmail({ apiKey, fetch }, { ...m, from: m.from ?? env.EMAIL_FROM ?? "" }),
    log: (line) => console.error(line),
    // REQ-11246: acuse al viajero con el botón de WhatsApp con Mila.
    acuse: ACUSE_CONTACTO_ON
      ? { whatsapp: env.WHATSAPP_NUMBER, logoUrl: `${(env.SITE_URL ?? "https://travelpuzzle.com.mx").replace(/\/+$/, "")}/brand/logo-tp-oscuro.png` }
      : undefined,
    // REQ-12262: 2 acuses por correo y 200 en total al día (cada acuse deja además un recordatorio pendiente).
    permitirAcuse: async (email) => (await dentroDelTope(cacheKvText(), `acuse:${email}`, 2)) && dentroDelTope(cacheKvText(), "acuse:total", 200),
    // REQ-11690: guardar el lead para el único recordatorio, solo con la bandera encendida (OK visual del PO, REQ-11693).
    seguimiento: RECORDATORIO_CONTACTO_ON ? await seguimientoDeps() : undefined,
  };
}

// REQ-11690
async function seguimientoDeps(): Promise<NonNullable<ContactDeps["seguimiento"]>> {
  const { createSeguimientoRepo } = await import("./seguimiento");
  const repo = createSeguimientoRepo(await seguimientoDb());
  return { nuevoCodigo: () => codigoLead(crypto.getRandomValues(new Uint8Array(16))), guardar: repo.guardar, now: () => new Date() };
}

/** REQ-11690: la base D1 por Prisma, como la lista de espera. */
export async function seguimientoDb() {
  const { getPrisma } = await import("@/lib/prisma");
  const p = getPrisma() as unknown as { $queryRawUnsafe<T>(q: string, ...v: unknown[]): Promise<T>; $executeRawUnsafe(q: string, ...v: unknown[]): Promise<number> };
  return { all: <T,>(sql: string, ...v: unknown[]) => p.$queryRawUnsafe<T[]>(sql, ...v), run: (sql: string, ...v: unknown[]) => p.$executeRawUnsafe(sql, ...v) };
}
