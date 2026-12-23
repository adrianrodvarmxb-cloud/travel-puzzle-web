/**
 * REQ-10846 y REQ-10847 · Ficha única, ola 7, bloques 19 «Completa tu viaje» y 20 «Otras experiencias en la ciudad»
 * (plan §3). Puro: sin I/O, sin banderas y sin reloj. Las tarjetas llegan ya elegidas por quien llama (el «cerca» único
 * `src/geo/lib/near.ts` para el transporte y la tarjeta de Kiwitaxi de `src/trips/lib/transfer-card.ts` tras su
 * bandera); aquí solo se aplican las reglas firmadas que no pueden fallar aunque el llamador se equivoque:
 * - 19 (decisión 29, REQ-10607; firma REQ-10764): transporte por ubicación en toda ficha; ningún producto de FREETOUR
 *   como «cerca»; Kiwitaxi (afiliado) nunca en una ficha de FREETOUR. La tarjeta de Kiwitaxi lleva el texto §L de
 *   afiliado del dictamen (19-11-2026, punto 20), literal y en español (versión vinculante, §J).
 * - 20: regla 60/40 (de pago / gratis; `mixRecommendations`, la misma del mapa y los correos) y tope por proveedor: en
 *   la primera vuelta ningún proveedor pasa de `OTHERS_PROVIDER_CAP`; si no alcanza para llenar, se completa con lo que
 *   quede (la regla de la página del home, REQ-10516). Nunca la propia ficha.
 */
import { holaflyPara } from "@/companions/lib/holafly"; // REQ-12289
import { conCostoPrimero } from "@/tours/lib/orden-origen"; // REQ-11218
import { mixRecommendations } from "@/booking/lib/recommendations";
import { NEAR_EXCLUDED_PROVIDERS, NEAR_MAX, transportAllowedFor } from "@/geo/lib/near";
import type { TransferCardView } from "@/trips/lib/transfer-card";
import { GUARANTEE_L } from "./guarantees";
import { avisoJ, textoLegalEn, type AvisoJView } from "./textos-idiomas"; // REQ-11427 REQ-11527
import { LEGAL_PATHS } from "@/legal/lib/labels";
import type { FichaLang, FichaModel } from "./model";

const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();

const COPY = {
  es: { completa: "Completa tu viaje", otras: (city: string) => `Otras experiencias en ${city}` },
  en: { completa: "Complete your trip", otras: (city: string) => `More experiences in ${city}` },
  pt: { completa: "Complete sua viagem", otras: (city: string) => `Outras experiências em ${city}` },
  fr: { completa: "Complétez votre voyage", otras: (city: string) => `Autres expériences à ${city}` },
  de: { completa: "Vervollständige deine Reise", otras: (city: string) => `Weitere Erlebnisse in ${city}` },
  it: { completa: "Completa il tuo viaggio", otras: (city: string) => `Altre esperienze a ${city}` },
};
// REQ-11427 REQ-11527: cada idioma del sitio con su texto (antes pt/fr/de/it caían a inglés).
const copy = (lang: FichaLang) => COPY[lang] ?? COPY.en;

/** Tarjeta de transporte propio o de agencia (ya elegida por `nearUnified`). */
export interface TransportCard { id: string; title: string; href: string; provider: string | null; imageUrl?: string | null }
/** `noteLang`: idioma real de la nota §L; `aviso`: leyenda §J cuando la nota va traducida (REQ-11427 REQ-11527). */
export interface AffiliateCard extends TransferCardView { note: string; noteLang?: string; aviso?: AvisoJView | null }

export interface CompleteTripBlockView { heading: string; transport: TransportCard[]; affiliate: AffiliateCard | null; esim: ReturnType<typeof holaflyPara> }

/** Bloque 19: transporte por ubicación y, fuera de FREETOUR, la tarjeta de Kiwitaxi con su nota §L; null si no hay nada. */
// REQ-10846
export function completeTripBlockView(f: Pick<FichaModel, "id" | "provider" | "lang" | "country">, transport: TransportCard[], kiwitaxi: TransferCardView | null): CompleteTripBlockView | null {
  const cards = transport
    .filter((t) => t.id !== f.id && !NEAR_EXCLUDED_PROVIDERS.includes(norm(t.provider)))
    .slice(0, NEAR_MAX);
  // REQ-11427 REQ-11527: la nota §L sale en el idioma de la página si su traducción coincide con el español vigente (huella);
  // si no, en español. Traducida, lleva la leyenda §J.
  const nota = textoLegalEn(GUARANTEE_L.afiliado, f.lang);
  const affiliate = kiwitaxi && transportAllowedFor(f.provider, { affiliate: true })
    ? { ...kiwitaxi, note: nota.text, noteLang: nota.lang, aviso: nota.traducido ? avisoJ(f.lang, LEGAL_PATHS.terms) : null }
    : null;
  // REQ-12289: la eSIM es de afiliado: como Kiwitaxi, nunca en una ficha de FREETOUR.
  const esim = transportAllowedFor(f.provider, { affiliate: true }) ? holaflyPara(f.country?.code, f.lang) : null;
  if (!cards.length && !affiliate && !esim) return null;
  return { heading: copy(f.lang).completa, transport: cards, affiliate, esim };
}

/** Tarjeta de otra experiencia de la ciudad. `paid`: con precio (va en el 60 %). */
export interface OtherCard {
  id: string; title: string; href: string; provider: string | null; imageUrl?: string | null; priceText?: string | null;
  /** REQ-10893: ruta de `/api/precio-local` para que el navegador pinte «Desde» en la moneda del visitante; null = no se pide. */
  localUrl?: string | null;
}

export const OTHERS_MAX = 3;
/** Tope por proveedor en la primera vuelta (con 3 tarjetas, a lo más 2 del mismo proveedor). */
export const OTHERS_PROVIDER_CAP = 2;

function capByProvider<T extends { provider: string | null }>(items: T[], cap: number, n: number): T[] {
  const count = new Map<string, number>();
  const first: T[] = [];
  const rest: T[] = [];
  for (const it of items) {
    const k = norm(it.provider);
    const c = count.get(k) ?? 0;
    if (c < cap) { first.push(it); count.set(k, c + 1); } else rest.push(it);
  }
  return [...first, ...rest].slice(0, Math.max(n, 0));
}

export interface OtherExperiencesBlockView { heading: string; items: OtherCard[] }

/** Bloque 20: 60/40 de pago y gratis, tope por proveedor, sin la propia ficha; null si no queda ninguna. */
// REQ-10847
export function otherExperiencesBlockView(
  f: Pick<FichaModel, "id" | "lang" | "city">,
  paid: OtherCard[],
  free: OtherCard[],
  opts: { includePaid: boolean; max?: number },
): OtherExperiencesBlockView | null {
  const n = opts.max ?? OTHERS_MAX;
  const seen = new Set<string>([f.id]);
  const uniq = (list: OtherCard[]) => list.filter((c) => (seen.has(c.id) ? false : (seen.add(c.id), true)));
  // REQ-11218: entre las de pago, primero las de otros proveedores y después las de FREETOUR con costo.
  const costo = (c: OtherCard) => ({ providerId: c.provider, price: paidIds.has(c.id) ? 1 : 0 });
  const paidIds = new Set(paid.map((c) => c.id));
  const p = conCostoPrimero(uniq(paid), costo);
  const fr = uniq(free);
  const mixed = mixRecommendations(p, fr, p.length + fr.length, opts.includePaid);
  // 60/40 primero (orden de mixRecommendations sobre n) y luego el tope por proveedor sobre esa mezcla.
  const head = mixRecommendations(p, fr, n, opts.includePaid);
  // REQ-11218: tras el tope por proveedor, lo con costo sigue antes que los free tours en lo que se pinta.
  const items = conCostoPrimero(capByProvider([...head, ...mixed.filter((c) => !head.includes(c))], OTHERS_PROVIDER_CAP, n), costo);
  if (!items.length || !f.city.name) return null;
  return { heading: copy(f.lang).otras(f.city.name), items };
}
