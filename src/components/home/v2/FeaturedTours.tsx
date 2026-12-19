'use client';

import { LineaVisitante, MontoVisitante } from '@/components/precio/MonedaVisitante'; // REQ-11458
import Link from '@/components/i18n/LocalizedLink';
import { useLanguage } from '@/lib/language-context';
import { homeCopy } from '@/home/lib/copy';
import { nameIn } from '@/home/lib/destinations';
import { formatCount, formatRating } from '@/home/lib/format';
import type { HomeTour } from '@/home/load';
import { TravelerFavoriteBadge } from '@/components/tours/TravelerFavoriteBadge';
import { HomeCarousel } from './HomeCarousel';
import { fromHomeTour } from '@/tours/lib/card-sources';
import { CardImage } from '@/components/ui/CardImage'; // REQ-11013

export type PriceLabels = Record<string, { main: string; approx: string | null }>;

/**
 * «Los más elegidos»: con CARRUSELES_HOME_ENABLED, ranking por medidor de reseñas de cualquier proveedor (REQ-450);
 * sin ella, la regla anterior (60/40 cuando hay tours de pago). Con frase de reseña real.
 * REQ-170: priceLabels (EUR + «aprox. MXN») llegan armados del servidor; sin ellos, el precio queda como hoy.
 */
export function FeaturedTours({ tours, priceLabels = {}, hasMore = false }: { tours: HomeTour[]; priceLabels?: PriceLabels; hasMore?: boolean }) {
  const { language } = useLanguage();
  const c = homeCopy(language);
  if (!tours.length) return null;
  // REQ-850…615: carrusel completo (todos los Favoritos por páginas) con el look de «¿A dónde vamos?».
  return (
    <section id="favoritos" className="mx-auto max-w-[1280px] scroll-mt-24 px-4 pt-24 md:px-8 md:pt-28">
    <HomeCarousel id="elegidos" eyebrow={c.featEyebrow} title={c.featHeadline} lang={language} seeAllLabel={c.seeAll}
      action={<Link href="/tours" className="font-semibold text-[#7CC4FF] hover:text-white">{c.seeAll} →</Link>}
      cards={tours.map((t) => fromHomeTour(t, { lang: language, priceLabel: priceLabels[t.id] }))} hasMore={hasMore} />
    </section>
  );
}

/** Tarjeta de tour del home. Sin uso desde REQ-520 (la reemplaza ExperienceCard); se conserva por la regla de no borrar código. */
export function HomeTourCard({ t, language, c, priceLabel }: { t: HomeTour; language: string; c: ReturnType<typeof homeCopy>; priceLabel?: PriceLabels[string] }) {
  const title = nameIn(t.titles, language);
  const rating = formatRating(t.rating);
  return (
    <Link href={`/tours/${t.id}`} className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#121D45] text-white transition-transform duration-300 hover:-translate-y-1">
      <div className="relative aspect-[16/10] bg-[#1B2A5E]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <CardImage src={t.image} alt={title} sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="h-full w-full object-cover" />
        {t.isFree && (
          <span className="font-data absolute right-3 top-3 rounded-md border border-free bg-[#0A1330]/70 px-2 py-0.5 text-[10px] uppercase tracking-[0.15em] text-free">{c.freeBadge}</span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2.5 p-5">
        {/* REQ-861: «★ Favorito» fuera de la foto (C5 de FREETOUR). */}
        <div className="flex items-center justify-between gap-2">
          <p className="font-data min-w-0 truncate text-[11px] uppercase tracking-[0.2em] text-[#A9B6D6]">{nameIn(t.cityNames, language)} · {t.duration}</p>
          <TravelerFavoriteBadge rating={t.rating} reviews={t.reviews} className="shrink-0" />
        </div>
        <h3 className="font-display line-clamp-2 text-xl font-semibold leading-snug">{title}</h3>
        {t.quote && <p className="line-clamp-2 text-sm italic leading-relaxed text-[#C9D6F5]">“{t.quote}”</p>}
        <div className="mt-auto flex items-center justify-between border-t border-white/10 pt-3.5 text-sm">
          <span>
            {rating && <><span className="text-[#F5B301]">★</span> <b>{rating}</b> </>}
            <span className="text-[#A9B6D6]">· {c.reviews(formatCount(t.reviews, language))}</span>
          </span>
          {!t.isFree && priceLabel ? (
            <span className="text-right">
              <span className="block font-semibold text-[#EAF54F]"><MontoVisitante text={priceLabel.main} /></span>
              {priceLabel.approx && <span className="block text-[11px] text-[#A9B6D6]"><LineaVisitante text={priceLabel.approx} main={priceLabel.main} /></span>}
            </span>
          ) : (
            <span className="font-semibold text-[#EAF54F]">{t.isFree ? c.free : `${t.currency} ${t.price}`}</span>
          )}
        </div>
      </div>
    </Link>
  );
}
