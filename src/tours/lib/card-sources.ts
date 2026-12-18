/**
 * REQ-520: de cada fuente de datos (tour del catálogo en /tours, tour del inicio, tarjeta de /destinos y
 * La Primera Pieza, viaje propio o de agencia) al mismo ExperienceCardModel. Puro; los tipos se importan sin código.
 */
import { isProviderCurrencyText } from "@/trips/lib/money"; // PO 16 dic 2026
import type { Tour } from "@/types";
import type { HomeTour } from "@/home/load";
import type { TourCardModel } from "@/destinations/lib/catalog";
import type { TripCard } from "@/trips/public-load";
import { nameIn } from "@/home/lib/destinations";
import { isNonFreetour } from "./orden-origen"; // REQ-11118
import { plainText } from "./provider-html"; // REQ-11140
import { cardDuration, cardPrice, experienceCard, type ExperienceCardModel, type PriceParts } from "./experience-card";

/** /tours: el formato y la etiqueta de precio llegan armados de la acción del servidor (fetchTours). */
// REQ-668: `href` = ficha final que manda el servidor (cardHrefs de fetchTours); sin ella, /tours/{id} como antes.
export function fromCatalogTour(t: Tour, o: { lang: string; formato?: string | null; priceLabel?: PriceParts | null; highlight?: string | null; href?: string | null; freeCancel?: boolean }): ExperienceCardModel {
  return experienceCard({
    key: t.id, href: o.href || `/tours/${t.id}`, title: t.title, image: t.images.find((x) => x && x.trim()) ?? t.titleImageURL ?? null,
    city: t.destination, duration: cardDuration({ raw: t.duration }, o.lang), description: o.highlight ? `“${o.highlight}”` : plainText(t.brief) /* REQ-11140: sin HTML del proveedor */,
    formato: o.formato, rating: t.rating, reviews: t.reviewsNumber, providerId: t.providerId ?? null,
    // REQ-11118: no FREETOUR → el operador real («Operado por …»); FREETOUR y sin dato, como antes.
    provider: isNonFreetour({ providerId: t.providerId }) ? (t.operator ?? t.provider) : t.provider,
    price: cardPrice({ free: t.price === 0, label: o.priceLabel ?? null, price: t.price, currency: t.currency }, o.lang),
    freeCancel: o.freeCancel, // REQ-11140
  }, o.lang);
}

/** Inicio («Los más elegidos», «Excursiones de un día»). */
export function fromHomeTour(t: HomeTour, o: { lang: string; priceLabel?: PriceParts | null }): ExperienceCardModel {
  return experienceCard({
    key: t.id, href: t.href || `/tours/${t.id}` /* REQ-668 */, title: nameIn(t.titles, o.lang), image: t.image,
    city: nameIn(t.cityNames, o.lang), duration: cardDuration({ minutes: t.durationMinutes ?? null, raw: t.duration }, o.lang),
    description: t.quote ? `“${t.quote}”` : t.briefs ? nameIn(t.briefs, o.lang) || null : null,
    formato: t.formato, rating: t.rating, reviews: t.reviews, ratingHidden: t.ratingHidden /* REQ-10652 */, provider: t.provider ?? null, operated: t.operated /* REQ-11118 */,
    price: cardPrice({ free: t.isFree, label: o.priceLabel ?? null, price: t.price, currency: t.currency }, o.lang),
  }, o.lang);
}

/** /destinos y /la-primera-pieza (componente de servidor, español; el precio ya viene armado). */
// REQ-665 (Gate 3): `lang` = idioma de la página; sin él, español como antes.
export function fromDestinationTour(t: TourCardModel, o: { price: PriceParts | null; city?: string | null; lang?: string }): ExperienceCardModel {
  const lang = o.lang ?? "es";
  // Viajes: priceLabel ya dice «Desde MXN $…» (src/destinations/load.ts).
  const price = t.kind === "own" && !o.price // REQ-11458: con etiqueta calculada, el viaje va igual que los tours
    ? (t.priceLabel ? { text: t.priceLabel, free: false } : null)
    : cardPrice({ free: t.isFreeTour, label: o.price, price: t.price, currency: t.currency }, lang);
  return experienceCard({
    key: t.id, href: t.href, title: t.title, image: t.image, city: t.city ?? o.city ?? null,
    duration: cardDuration({ raw: t.duration, days: t.durationDays ?? null }, lang), description: t.summary ?? null,
    formato: t.formato, rating: t.rating, reviews: t.reviews, providerId: t.providerId ?? null /* REQ-10652 */, provider: t.provider, price,
    operated: isNonFreetour({ providerId: t.providerId, kind: t.kind }) || undefined, // REQ-11118
  }, lang);
}

/** Viajes propios y de agencias (Big Bus, Extime, Exotic Escapes…): proveedor = agencia; sin agencia, Travel Puzzle (REQ-148). */
export function fromTripCard(t: TripCard, lang: string, from: string): ExperienceCardModel {
  // PO 16 dic 2026: la moneda del proveedor («EUR €90 en moneda del proveedor») va abajo en chico; antes iba en la misma línea.
  const price = t.price ? (isProviderCurrencyText(t.price.original)
    ? { text: `${from} ${t.price.main}`, free: false, sub: t.price.original }
    : { text: t.price.original ? `${from} ${t.price.main} · ${t.price.original}` : `${from} ${t.price.main}`, free: false }) : null;
  return experienceCard({
    key: t.id, href: t.path, title: t.title, image: t.image, city: t.cities[0] ?? t.places ?? null,
    duration: cardDuration({ days: t.durationDays }, lang), description: t.summary || null,
    formato: t.formato, rating: null, reviews: 0, provider: t.provider ?? null, operated: true /* REQ-11118: agencia o Travel Puzzle */, price,
  }, lang);
}

/** REQ-668: pone a cada tour del inicio la ficha final (sin resolver, /tours/{id} como antes). Puro. */
export function withFinalHref(resolve?: Map<string, string>) {
  // Misma clave que canonicalHrefs (seo/lib/itemlist.ts); sin importarlo, para no llevar el catálogo al navegador.
  return <T extends { id: string }>(t: T): T & { href: string } => ({ ...t, href: resolve?.get(`tour:${t.id}`) ?? `/tours/${t.id}` });
}

/** REQ-11524: el viaje enlaza su ficha de /destinos (misma clave `viaje:{slug}` de canonicalHrefs), sin el 301 de /viajes. */
export function withFinalTripPath(resolve?: Map<string, string>) {
  return <T extends { path: string }>(t: T): T => ({ ...t, path: resolve?.get(`viaje:${t.path.split("/").pop()}`) ?? t.path });
}
