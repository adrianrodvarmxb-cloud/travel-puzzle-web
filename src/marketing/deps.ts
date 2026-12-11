// Arma las dependencias reales del dominio marketing (D1 vía Prisma). REQ-11202 / REQ-11203 / REQ-11204.
import { getPrisma } from "@/lib/prisma";
import { dbDePrisma } from "@/proveedores/repository";
import { optOutChecker } from "@/notifications/lib/opt-out";
import { createMarketingRepo } from "./repository";
import type { MarketingDeps } from "@/booking/notify";

export function marketingRepo() {
  return createMarketingRepo(dbDePrisma(getPrisma() as never), { log: console.warn });
}

/** Para los correos: preferencia guardada y lista «No publicidad» (REQ-267) si existe. */
export function marketingDepsFromEnv(env: Record<string, string | undefined>): MarketingDeps {
  const repo = marketingRepo();
  return { get: (email) => repo.get(email), noPublicidad: optOutChecker(env.EMAIL_NO_PUBLICIDAD) };
}
