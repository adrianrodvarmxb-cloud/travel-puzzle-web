/**
 * REQ-10964 · Dependencias reales del cobro con retención de Tangol: la ficha del tour (misma carga que la página de
 * reserva), las tarifas en vivo por la pasarela con la caché del borde (`tangolRatesDeps`), D1 por Prisma y la
 * retención de Stripe de REQ-3482 (`createPaymentLink` con `hold`, que crea la fila de `Payment`). Solo cableado.
 */
import { getPrisma } from "@/lib/prisma";
import { createPaymentLink } from "@/payments/service";
import { linkDeps } from "@/payments/deps";
import { requestRef } from "@/trips/lib/request";
import { loadTangolRates, tangolRatesDeps } from "./tangol-rates";
import type { TangolPurchaseDeps } from "./tangol-purchase";

const TANGOL = "tangol";

// REQ-10964
export async function tangolPurchaseDeps(env: Record<string, string | undefined>): Promise<TangolPurchaseDeps> {
  const [{ tourFichaDeps, loadTourFicha }, rates] = await Promise.all([import("@/ficha/source-tour"), tangolRatesDeps(env)]);
  const prisma = getPrisma();
  return {
    now: new Date(),
    holdFlag: env.STRIPE_HOLD_ENABLED,
    stripeFlag: env.STRIPE_ENABLED,
    findTour: async (slug) => {
      const { load } = await loadTourFicha(await tourFichaDeps(), slug, "es");
      if (!load.ok) return null;
      const f = load.ficha;
      const externalId = Number(f.externalRef);
      if (f.provider.trim().toLowerCase() !== TANGOL || !Number.isInteger(externalId) || externalId <= 0) return null;
      return { id: f.id, slug, title: f.title, externalId, ages: f.facts.ages, allowedAge: f.facts.allowedAge ?? null /* REQ-11775 */ };
    },
    loadRates: (externalId) => loadTangolRates(externalId, rates),
    newId: () => `req_${crypto.randomUUID().replace(/-/g, "")}`,
    newRef: () => requestRef(new Date(), crypto.randomUUID()),
    saveRequest: async (row) => void (await prisma.tripRequest.create({ data: row as never })),
    setRequestStatus: (id, status) => prisma.tripRequest.update({ where: { id }, data: { status } }),
    createHold: (input) => createPaymentLink(input, linkDeps()),
    log: (donde, err) => console.error(donde, err instanceof Error ? err.message : err),
  };
}
