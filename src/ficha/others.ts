/**
 * REQ-10862 · Fuente de «Otras experiencias en la ciudad» (bloque 20 de la ficha única; raíz del dominio: orquesta, no
 * calcula). Pide a la base, por separado, las experiencias de pago y las gratis de la misma ciudad (las más reseñadas
 * primero, hasta `OTHERS_POOL` de cada lado para que el tope por proveedor de REQ-10847 tenga de dónde escoger) y las
 * convierte en tarjetas con `otherCardsFrom`. Con `includePaid` apagado no consulta las de pago (REQ-014: no se recomienda
 * lo que no se puede reservar). Recibe la base por parámetro (DIP); nunca importa Prisma ni lee `process.env` aquí.
 * Si la base falla, el error sube: la página deja el bloque fuera y sigue (regla 7).
 */
import { LANGUAGES } from "@/catalog/lib/tour-rows";
import type { FxRates } from "@/trips/lib/money";
import type { OtherCard } from "./lib/cross-sell-view";
import type { FichaLang } from "./lib/model";
import { otherCardsFrom, type OtherTourRow } from "./lib/others-input";

/** Filas por lado (de pago y gratis). Con 3 tarjetas y tope de 2 por proveedor, 12 alcanzan para variar. */
export const OTHERS_POOL = 12;

export interface OthersDeps {
  /** Tours publicados de la ciudad, de pago (`paid`) o gratis, sin `excludeId`, más reseñados primero. */
  toursInCity(q: { cityId: number; excludeId: string; paid: boolean; take: number; langs: string[] }): Promise<OtherTourRow[]>;
}

export interface OthersQuery {
  cityId: number;
  /** La propia ficha, que nunca sale. */
  excludeId: string;
  lang: FichaLang;
  /** `paidInRecommendations(env)`: solo con PAID_TOURS_ENABLED y PAID_TOURS_IN_RECOMMENDATIONS encendidas. */
  includePaid: boolean;
  rates: FxRates | null;
  /** REQ-10893: `localCurrencyOn(env)`; con ella, cada tarjeta con precio lleva `localUrl`. */
  localCurrency?: boolean;
}

export interface OthersResult { paid: OtherCard[]; free: OtherCard[]; includePaid: boolean }

/** REQ-11454: títulos que usa la tarjeta (`pickTitle`: idioma de la ficha, luego es, luego en); los otros idiomas no se leen. */
export const titleLangs = (lang: string): string[] => [...new Set([lang, "es", "en"])];

// REQ-10862
export async function loadOtherExperiences(deps: OthersDeps, q: OthersQuery): Promise<OthersResult> {
  const base = { cityId: q.cityId, excludeId: q.excludeId, take: OTHERS_POOL, langs: titleLangs(q.lang) }; // REQ-11454
  const [paidRows, freeRows] = await Promise.all([
    q.includePaid ? deps.toursInCity({ ...base, paid: true }) : Promise.resolve([] as OtherTourRow[]),
    deps.toursInCity({ ...base, paid: false }),
  ]);
  const opts = { lang: q.lang, excludeId: q.excludeId, rates: q.rates, localCurrency: q.localCurrency === true }; // REQ-10893
  const paid = otherCardsFrom(paidRows, opts).paid;
  const free = otherCardsFrom(freeRows, opts).free;
  return { paid, free, includePaid: q.includePaid };
}

/**
 * REQ-11454 (reporte de D1 del 19-12-2026, run 50515742014): la lectura se comparte por ciudad (y pago) en vez de
 * una por ficha: se pide un tour de más sin excluir nada y cada ficha quita el suyo en memoria. La caché llega por parámetro.
 */
export function withCityCache(deps: OthersDeps, cache: <T>(key: string, load: () => Promise<T>) => Promise<T>): OthersDeps {
  return {
    toursInCity: async (q) => {
      // Una copia por ciudad para los 6 idiomas; `pickTitle` escoge el título al pintar.
      const key = `fichaOtros?city=${q.cityId}&paid=${q.paid}&take=${q.take}`;
      const rows = await cache(key, () => deps.toursInCity({ ...q, excludeId: "", take: q.take + 1, langs: [...LANGUAGES] }));
      return rows.filter((r) => r.id !== q.excludeId).slice(0, q.take);
    },
  };
}

/** REQ-11454: la dependencia real con la caché compartida (KV global, 1 día, como el índice del catálogo: el catálogo se sincroniza una vez al día). */
export async function cachedOtherExperiencesDeps(): Promise<OthersDeps> {
  const { cached, POLICY } = await import("@/cache/edge");
  return withCityCache(await otherExperiencesDeps(), (key, load) => cached(key, POLICY.catalogo, load, { swr: true }));
}

/** Dependencia real: D1 por el Prisma público (el filtro de proveedores tras bandera ya viene puesto, REQ-3311). */
// REQ-10862
export async function otherExperiencesDeps(): Promise<OthersDeps> {
  const { getPrisma } = await import("@/lib/prisma");
  return {
    toursInCity: async ({ cityId, excludeId, paid, take, langs }) => {
      // REQ-11394: (cityId, isActive) + orden por reseñas lo resuelve el índice Tour_cityId_isActive_reviewsNumber_idx
      // (migración 0043) leyendo solo los tours de la ciudad; antes recorría todos los activos.
      const rows = await getPrisma().tour.findMany({
        where: { cityId, isActive: true, id: { not: excludeId }, titleImageURL: { startsWith: "https://" }, priceValue: paid ? { gt: 0 } : 0 },
        orderBy: [{ reviewsNumber: "desc" }],
        take,
        select: {
          id: true, slug: true, providerId: true, priceValue: true, priceCurrency: true, titleImageURL: true, reviewsNumber: true,
          // REQ-11454: antes leía los 6 idiomas de cada tour (84 filas × 27 mil fichas al día en D1).
          translations: { where: { language: { in: langs } }, select: { language: true, title: true } },
          city: { select: { slug: true } },
          country: { select: { iso2: true } },
        },
      });
      // Decimal → número, como el resto de la ficha.
      return rows.map((r) => ({ ...r, priceValue: Number(r.priceValue) })) as OtherTourRow[];
    },
  };
}
