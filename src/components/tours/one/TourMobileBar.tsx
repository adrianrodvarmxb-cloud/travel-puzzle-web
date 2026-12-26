'use client';
import { LineaVisitante, MontoVisitante } from '@/components/precio/MonedaVisitante'; // REQ-11458
import type React from 'react';

import { useLanguage } from '@/lib/language-context';
import { GRUPO_COPY } from '@/booking/lib/grupo-copy';
import { formatRating } from '@/home/lib/format';
import { waLink } from '@/home/lib/copy';
import { advisorText, bookingCopy, priceText, type BookingMode } from '@/tours/lib/booking-cta';
import type { Tour } from '@/types';
import type { TourPriceLabel } from '@/tours/lib/price-label';

/** Barra fija abajo en celular: precio, calificación y el botón para apartar (gate 3 de la auditoría de diseño). */
export function TourMobileBar({ tour, mode, whatsapp, onAdvisorClick, priceLabel = null, cupo = null, desde = null }: { tour: Tour; priceLabel?: TourPriceLabel | null; /** REQ-12334: cupo cuando el precio es del grupo. */ cupo?: number | null; /** REQ-12351: «Desde» del panel, cuando el precio es el más bajo. */ desde?: string | null; mode: BookingMode; whatsapp?: string; onAdvisorClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void }) {
  const { t, language } = useLanguage();
  const copy = bookingCopy(language);
  const rating = formatRating(tour.rating);
  const wa = waLink(whatsapp, advisorText(tour.title, language));
  const href = mode === 'advisor' ? wa : '#disponibilidad';
  if (!href) return null;
  // REQ-170: EUR con MXN aproximado (del servidor) si coincide con el precio que se pinta.
  const label = priceLabel && tour.price > 0 && priceLabel.amount === tour.price ? priceLabel : null;

  const grupo = cupo !== null && tour.price > 0 ? GRUPO_COPY[(language in GRUPO_COPY ? language : 'en') as keyof typeof GRUPO_COPY] : null; // REQ-12334, UX-101

  return (
    <div data-barra-celular className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0A1330]/95 px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3 backdrop-blur lg:hidden">
      <div className="mx-auto flex max-w-xl items-center justify-between gap-4">
        <div className="min-w-0">
          <p className={`font-display text-lg font-bold leading-tight ${tour.price === 0 ? 'text-free' : 'text-white'}`}>{desde && tour.price > 0 && `${desde} `}{label ? <MontoVisitante text={label.main} /> : priceText(tour.price, tour.currency, t('tours.free'))}{grupo && ` ${grupo.total}`}</p>
          {(grupo || label?.approx) && <p className="text-xs text-[#C9D6F5]">{grupo && cupo !== null && grupo.rango(cupo)}{grupo && label?.approx && ' · '}{label?.approx && <LineaVisitante text={label.approx} main={label.main} />}</p>}
          {rating && <p className="text-xs text-[#A9B6D6]"><span className="text-[#F5B301]">★</span> {rating} · {t('reviews.count', '{count} reviews').replace('{count}', tour.reviewsNumber.toLocaleString('es-MX'))}</p>}
        </div>
        <a
          href={href}
          {...(mode === 'advisor' ? { target: '_blank', rel: 'noopener noreferrer', onClick: onAdvisorClick } : {})}
          className="shrink-0 rounded-xl bg-[#C12909] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#A32207]"
        >
          {copy.barCta(mode)}
        </a>
      </div>
    </div>
  );
}
