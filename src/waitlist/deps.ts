// I/O · REQ-11408: arma las dependencias reales de la lista de espera (D1 por Prisma, API de FREETOUR) desde el entorno.
// Sin variables nuevas (tope de 128): la bandera viaja en ADULT_CONTACT_CHECK_ENABLED (lib/flag.ts).
import { getPrisma } from "@/lib/prisma";
import { cacheKvText } from "@/cache/kv-binding";
import { kvTokenStore } from "@/freetour/lib/token-store";
import { dentroDelTope } from "@/ops/lib/tope";
import { createFreetourApi, FreetourError } from "@/freetour/api";
import { resolveFreetourConfig } from "@/freetour/lib/hosts";
import { eventDetailPath } from "@/freetour/lib/event-path";
import { zFTEventDetail } from "@/lib/api/schemas/FTEvent.Schema";
import { createWaitlistRepo, type DbWaitlist } from "./repo";
import type { JoinDeps } from "./join";
import { hashToken, newToken, tokenShapeOk } from "./lib/token";
import { waitlistWhatsappOn } from "./lib/flag";
import { cuerpoListaEspera, milaLoMando, urlAvisosListaEspera } from "./lib/mila";

type Env = Record<string, string | undefined>;

export function waitlistDb(): DbWaitlist {
  const p = getPrisma() as unknown as { $queryRawUnsafe<T>(q: string, ...v: unknown[]): Promise<T>; $executeRawUnsafe(q: string, ...v: unknown[]): Promise<number> };
  return { all: <T,>(sql: string, ...v: unknown[]) => p.$queryRawUnsafe<T[]>(sql, ...v), run: (sql: string, ...v: unknown[]) => p.$executeRawUnsafe(sql, ...v) };
}

/** Evento de FREETOUR en vivo (nunca de la caché); null si no existe. */
export function freetourEvent(env: Env) {
  const config = resolveFreetourConfig(env);
  const kv = cacheKvText();
  // REQ-12262: el token se comparte; FREETOUR bloquea la cuenta por exceso de entradas.
  const api = createFreetourApi({ config, fetch, tokenStore: kv ? kvTokenStore(kv) : undefined });
  return async (id: string) => {
    try {
      return zFTEventDetail.parse(((await api.get(eventDetailPath(config.apiVersion, id))) as { data: unknown }).data);
    } catch (e) {
      if (e instanceof FreetourError && e.status === 404) return null;
      throw e;
    }
  };
}

/** Perezoso: la base y la API se arman solo si los datos ya pasaron la validación. */
export function joinDepsFromEnv(env: Env): JoinDeps {
  return {
    repo: { insert: (e) => createWaitlistRepo(waitlistDb()).insert(e) },
    event: (id) => freetourEvent(env)(id),
    title: async (tour) => {
      if (!tour) return null;
      const t = await getPrisma().tour.findUnique({ where: { id: tour }, select: { providerTitle: true } });
      return t?.providerTitle ?? null;
    },
    now: new Date(),
    id: () => crypto.randomUUID(),
    permitir: (email) => dentroDelTope(cacheKvText(), `espera:${email}`, 5),
  };
}

/**
 * REQ-11409: la ronda (cron). REQ-11420: el aviso por WhatsApp (Mila) solo con «lista-espera-whatsapp» en la bandera y el
 * puente de avisos configurado; Mila decide texto (24 h) o plantilla aprobada, y si no sale, el correo ya salió.
 */
export function roundDepsFromEnv(env: Env): import("./round").RoundDeps {
  const site = (env.SITE_URL ?? "https://travelpuzzle.com.mx").replace(/\/+$/, "");
  const ev = freetourEvent(env);
  const milaUrl = waitlistWhatsappOn(env.ADULT_CONTACT_CHECK_ENABLED) ? urlAvisosListaEspera(env.MILA_AVISOS_URL) : null;
  return {
    ...(milaUrl && {
      whatsapp: async (e) => {
        const cuerpo = cuerpoListaEspera(e, { oferta: e.oferta, enlace: e.reservarUrl, vence: e.expiresAt });
        if (!cuerpo) return false;
        const res = await fetch(milaUrl, { method: "POST", headers: { authorization: `Bearer ${env.MILA_AVISOS_SECRET ?? ""}`, "content-type": "application/json" },
          body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(15_000) });
        if (!res.ok) throw new Error(`avisos/lista-espera ${res.status}`);
        return milaLoMando(await res.json().catch(() => null));
      },
    }),
    repo: createWaitlistRepo(waitlistDb()),
    seats: async (id) => {
      const e = await ev(id);
      return e ? (e.isAvailable ? e.availableAdultPlaces : 0) : null;
    },
    correo: async (m) => {
      const { sendEmail } = await import("@/notifications/resend");
      return sendEmail({ apiKey: env.RESEND_API_KEY ?? "", fetch }, { ...m, from: env.EMAIL_FROM ?? "", replyTo: env.EMAIL_REPLY_TO });
    },
    token: () => newToken((a) => crypto.getRandomValues(a)),
    now: new Date(),
    siteUrl: site,
    ...(env.WHATSAPP_NUMBER?.trim() ? { numeroWhatsapp: env.WHATSAPP_NUMBER.trim() } : {}), // REQ-11178 REQ-11389
    log: console.log,
    // REQ-11984
    avisarPO: async (x) => {
      const [{ avisarPO, canalesAvisoPODesdeEntorno }, { sendEmail }] = await Promise.all([import("@/notifications/aviso-po"), import("@/notifications/resend")]);
      return avisarPO(x, canalesAvisoPODesdeEntorno(env, { fetch, sendEmail, log: console.log }));
    },
  };
}

/** REQ-11409: la fila de un enlace de la lista de espera (solo con un token de forma válida). */
export async function entryByToken(token: string) {
  if (!tokenShapeOk(token)) return null;
  return createWaitlistRepo(waitlistDb()).byToken(await hashToken(token));
}

/** REQ-11409: «ya no me interesa» confirmado con el botón. */
export async function cancelByToken(token: string): Promise<boolean> {
  const e = await entryByToken(token);
  return e ? createWaitlistRepo(waitlistDb()).cancel(e.id, new Date().toISOString()) : false;
}
