// I/O · REQ-11408: arma las dependencias reales de la lista de espera (D1 por Prisma, API de FREETOUR) desde el entorno.
// Sin variables nuevas (tope de 128): la bandera viaja en ADULT_CONTACT_CHECK_ENABLED (lib/flag.ts).
import { getPrisma } from "@/lib/prisma";
import { createFreetourApi, FreetourError } from "@/freetour/api";
import { resolveFreetourConfig } from "@/freetour/lib/hosts";
import { eventDetailPath } from "@/freetour/lib/event-path";
import { zFTEventDetail } from "@/lib/api/schemas/FTEvent.Schema";
import { createWaitlistRepo, type DbWaitlist } from "./repo";
import type { JoinDeps } from "./join";

type Env = Record<string, string | undefined>;

export function waitlistDb(): DbWaitlist {
  const p = getPrisma() as unknown as { $queryRawUnsafe<T>(q: string, ...v: unknown[]): Promise<T>; $executeRawUnsafe(q: string, ...v: unknown[]): Promise<number> };
  return { all: <T,>(sql: string, ...v: unknown[]) => p.$queryRawUnsafe<T[]>(sql, ...v), run: (sql: string, ...v: unknown[]) => p.$executeRawUnsafe(sql, ...v) };
}

/** Evento de FREETOUR en vivo (nunca de la caché); null si no existe. */
export function freetourEvent(env: Env) {
  const config = resolveFreetourConfig(env);
  const api = createFreetourApi({ config, fetch });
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
  };
}
