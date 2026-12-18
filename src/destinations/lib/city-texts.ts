/**
 * REQ-11427 REQ-11528: textos de las tarjetas de la página de ciudad en el idioma de la página (pt, fr, it, de).
 * El árbol de destinos se arma una vez en español con el título en inglés (REQ-662/665); aquí, sin mutarlo, cada
 * tarjeta toma su texto guardado en ese idioma: los tours del catálogo, su `TourTranslation`; los viajes de agencia,
 * `Trip.translations` (las llena el cron de traducción, PR #1345). Si falta, cae al español. El «Desde» del precio de
 * los viajes va en el idioma. Puro: los textos llegan ya leídos (destinations/city-texts.ts).
 */
import { scrubTitle } from "@/tours/lib/titulo-free-tour";
import type { CityNode, TourCardModel } from "./catalog";
import { localized, type Translations } from "@/trips/lib/translation";
import { tripFromLabel } from "@/trips/lib/copy-desde";

/** Idiomas con textos propios guardados que el árbol (es + en) no trae. */
export const CITY_TEXT_LANGS = ["pt", "fr", "it", "de"] as const;
export const needsCityTexts = (lang: string): boolean => (CITY_TEXT_LANGS as readonly string[]).includes(lang);

export interface TourTextRow { tourId: string; language: string; title: string | null }
export interface TripTextRow { id: string; titleEs: string; summaryEs: string | null; translations: unknown }
export interface CityTexts { tours: TourTextRow[]; trips: TripTextRow[] }

const has = (s: string | null | undefined): s is string => !!s && !!s.trim();

/** «Desde MXN $1,200» (como lo arma load.ts en español) → «A partir de MXN $1,200», «Ab …», etc. */
export function priceLabelIn(label: string | null | undefined, lang: string): string | null | undefined {
  if (!label) return label;
  const m = /^Desde\s+(.+)$/.exec(label);
  return m ? `${tripFromLabel(lang)} ${m[1]}` : label;
}

// REQ-11427 REQ-11528
export function cityWithTexts(city: CityNode, lang: string, texts: CityTexts): CityNode {
  if (!needsCityTexts(lang)) return city;
  const tourTitle = new Map<string, { own?: string; es?: string }>();
  for (const r of texts.tours) {
    if (!has(r.title)) continue;
    const e = tourTitle.get(r.tourId) ?? {};
    if (r.language === lang) e.own = r.title.trim();
    else if (r.language === "es") e.es = r.title.trim();
    tourTitle.set(r.tourId, e);
  }
  const trips = new Map(texts.trips.map((t) => [t.id, t]));
  const tour = (t: TourCardModel): TourCardModel => {
    if (t.kind === "own") {
      const tr = trips.get(t.id);
      if (!tr) return { ...t, priceLabel: priceLabelIn(t.priceLabel, lang) };
      const tl = (tr.translations ?? {}) as Translations;
      return {
        ...t,
        title: localized(tl, lang, "title", tr.titleEs || t.title),
        summary: has(tr.summaryEs) ? localized(tl, lang, "summary", tr.summaryEs) : t.summary,
        priceLabel: priceLabelIn(t.priceLabel, lang),
      };
    }
    const e = tourTitle.get(t.id);
    const title = e?.own ?? e?.es;
    const clean = title ? scrubTitle(title) : null; // REQ-11573 // REQ-1245: igual que el título del árbol
    return clean ? { ...t, title: clean } : t;
  };
  const list = (xs: TourCardModel[]) => xs.map(tour);
  return {
    ...city,
    freeTours: list(city.freeTours), paidTours: list(city.paidTours), ownTrips: list(city.ownTrips), transportTrips: list(city.transportTrips),
    ...(city.onlineTours ? { onlineTours: list(city.onlineTours) } : {}),
  };
}

/** Ids de los viajes de la ciudad (para leer sus traducciones). */
export const cityTripIds = (city: CityNode): string[] =>
  [...new Set([...city.ownTrips, ...city.transportTrips, ...city.freeTours, ...city.paidTours].filter((t) => t.kind === "own").map((t) => t.id))];
