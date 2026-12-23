import { LineaVisitante, MontoVisitante } from '@/components/precio/MonedaVisitante'; // REQ-11458
import { publicRating } from "@/ficha/lib/rating-visibility"; // REQ-10652
import Link from '@/components/i18n/LocalizedLink';
import type { TourCardModel } from '@/destinations/lib/catalog';
import { formatRating } from '@/home/lib/format';
import { isTravelerFavorite, operatedBy } from '@/tours/lib/favorite';
import { operatedByFor } from '@/taxonomy/lib/copy';
import { primeraPiezaBadge } from '@/tours/lib/badge';
import { cardPrice } from '@/tours/lib/price-label';
import { FREE_TOUR_LABEL } from '@/tours/lib/notice'; // REQ-11250
import type { FxRates } from '@/trips/lib/money';
import { ExperienceCard } from '@/components/tours/ExperienceCard';
import { fromDestinationTour } from '@/tours/lib/card-sources';
import { tourPriceLabel } from '@/tours/lib/price-label';
import { textoGrupo } from '@/tours/lib/grupo'; // REQ-11904
import { CardImage } from '@/components/ui/CardImage'; // REQ-11013
import { seccionesCopy } from '@/destinations/lib/secciones-copy';

/** Oculto desde REQ-170 (la tarjeta usa cardPrice, con MXN aproximado). Se conserva por la regla de no borrar código. */
export const price = (t: TourCardModel) =>
    t.kind === 'own' ? t.priceLabel ?? 'A cotizar' : t.isFreeTour ? FREE_TOUR_LABEL /* REQ-11250 */ : `Desde ${t.currency} ${Number.isInteger(t.price) ? t.price : t.price.toFixed(2)}`;

/**
 * Sin uso desde REQ-520 (TourGrid pinta ExperienceCard); se conserva por la regla de no borrar código.
 * Tarjeta de tour en /destinos y /la-primera-pieza. Nada se sobrepone a la foto (REQ-098, C5):
 * la insignia y «Favorito» van debajo. El proveedor se nombra; FREETOUR nunca.
 * Componente de servidor: el precio (REQ-170) se formatea aquí con idioma fijo (INC-001).
 */
/** T5 (REQ-416): con `guideCopy`, «guía local» solo si el tour tiene guía en persona. */
export function DestinationTourCard({ tour, rates = null, guideCopy = false }: { tour: TourCardModel; rates?: FxRates | null; guideCopy?: boolean }) {
    const p = cardPrice(tour, rates);
    // REQ-10652 (decisión 18): la nota de Tangol no se pinta; el orden de la lista se calculó con el dato real.
    const shown = publicRating(tour.providerId, tour.rating, tour.reviews);
    const rating = formatRating(shown.rating);
    const favorite = isTravelerFavorite({ rating: shown.rating, reviews: shown.reviews });
    // REQ-804 (D2): la insignia de propina solo por primeraPiezaBadge (oculta si fullPricePerGroup > 0). Sin evento elegido, como la ficha.
    const badge = primeraPiezaBadge({ isFreeTour: tour.isFreeTour, fullPricePerGroup: {}, groupSize: 1 });
    return (
        <Link href={tour.href} className="flex h-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#121D45] text-white transition-colors hover:border-[#008DFF]/60">
            <div className="aspect-[16/10] bg-[#1B2A5E]">
                {tour.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <CardImage src={tour.image} alt={tour.title} sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="h-full w-full object-cover" />
                ) : (
                    <span className="flex h-full items-center justify-center text-4xl opacity-50" aria-hidden>🌍</span>
                )}
            </div>
            <div className="flex flex-1 flex-col gap-2 p-4">
                {(badge || favorite) && (
                    <div className="flex flex-wrap gap-1.5">
                        {badge && <span className="rounded-md border border-[#7CC4FF]/60 px-2 py-0.5 text-[11px] font-semibold text-[#7CC4FF]">{badge}</span>}
                        {favorite && <span className="rounded-md bg-[#EAF54F] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#0A1330]">★ Favorito de los viajeros</span>}
                    </div>
                )}
                <h3 className="font-display line-clamp-2 text-base font-semibold leading-snug">{tour.title}</h3>
                {tour.kind !== 'own' && <p className="line-clamp-1 text-xs text-[#A9B6D6]">{guideCopy ? operatedByFor(tour.provider, tour.guiaEnPersona !== false, operatedBy(tour.provider, 'es')) : operatedBy(tour.provider, 'es')}</p>}
                <div className="mt-auto flex items-center justify-between gap-2 border-t border-white/10 pt-3 text-sm">
                    <span className="text-[#C9D6F5]">
                        {rating ? <><span className="text-[#F5B301]">★</span> <b>{rating}</b> <span className="text-[#A9B6D6]">· {shown.reviews.toLocaleString('es-MX')}</span></> : tour.duration ? `${tour.duration} h` : ''}
                    </span>
                    <span className="text-right">
                        <span className="block font-semibold text-[#EAF54F]"><MontoVisitante text={p.main} /></span>
                        {p.approx && <span className="block text-[11px] text-[#A9B6D6]"><LineaVisitante text={p.approx} main={p.main} /></span>}
                    </span>
                </div>
            </div>
        </Link>
    );
}

/** REQ-11458: viaje propio o de agencia (cobro con Stripe): pesos finales y «Equivale a €475 EUR»; en MXN o sin tipo de cambio, como hoy. */
function ownTripLabel(t: TourCardModel, rates: FxRates | null, lang: string) {
    const p = t.ownPrice;
    if (!p || p.currency === 'MXN') return null;
    return tourPriceLabel(p.amount, p.currency, rates, lang, { providerId: 'agencia' });
}

const GRID = 'mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3';

export function TourGrid({ tours, rates = null, lang = 'es', limit = Infinity }: { tours: TourCardModel[]; rates?: FxRates | null; /** REQ-665 (Gate 3): idioma de la página (servidor). */ lang?: string; /** T5 (REQ-416): la tarjeta única no dice «guía local»; se acepta para no romper ToursByFormat. */ guideCopy?: boolean; /** REQ-11735: tarjetas a la vista; las demás van en el HTML, con su enlace, tras «Ver más». */ limit?: number }) {
    /* REQ-520: tarjeta única (guideCopy de T5 no aplica: la tarjeta nombra al operador sin «guía local»); el precio de pago (REQ-170, D4) se arma aquí en el servidor con idioma fijo. */
    const item = (t: TourCardModel) => {
        const label = t.isFreeTour ? null : t.kind === 'own' ? ownTripLabel(t, rates, lang) : tourPriceLabel(t.price, t.currency, rates, lang, { providerId: t.providerId }); // REQ-11211, REQ-11458
        return <li key={t.id}><ExperienceCard card={fromDestinationTour(t, { price: label ? { main: label.main, approx: label.approx, grupo: textoGrupo(t.grupoMin, lang) } : null, lang }) /* REQ-11904 */} /></li>;
    };
    const rest = tours.slice(limit);
    const c = seccionesCopy(lang);
    return (
        <>
            <ul className={GRID}>{tours.slice(0, limit).map(item)}</ul>
            {rest.length > 0 && (
                <details className="group/mas mt-5">
                    <summary className="mx-auto flex min-h-11 w-fit cursor-pointer list-none items-center rounded-full border border-white/30 px-6 text-sm font-semibold text-white hover:border-white/60 [&::-webkit-details-marker]:hidden">
                        <span className="group-open/mas:hidden">{c.verMas(rest.length)}</span>
                        <span className="hidden group-open/mas:inline">{c.verMenos}</span>
                    </summary>
                    <ul className={GRID}>{rest.map(item)}</ul>
                </details>
            )}
        </>
    );
}
