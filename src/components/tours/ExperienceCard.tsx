/* eslint-disable @next/next/no-img-element */
import { useId } from 'react';
import { LineaVisitante, MontoVisitante } from '@/components/precio/MonedaVisitante'; // REQ-11458
import { DEFER_PAINT_CLASS } from '@/tours/lib/defer-paint';
import Link from '@/components/i18n/LocalizedLink';
import type { ExperienceCardModel } from '@/tours/lib/experience-card';
import { imgLoading, transformedSrc, transformedSrcSet } from '@/perf/lib/image';

/** REQ-1560: anchos de las fotos de los carruseles del inicio en celular (tope 480 px). */
export const CARRUSEL_MOVIL_WIDTHS = [320, 480];

/**
 * REQ-583: es un <a href> real con título, ciudad · duración, precio y operador en texto (se lee sin JS).
 * REQ-520…527: la única tarjeta de experiencia del sitio (/tours, inicio, /destinos, La Primera Pieza, viajes de agencias).
 * Presentacional: recibe el modelo ya resuelto (src/tours/lib/experience-card.ts) y solo pinta. Sin hooks ni Intl,
 * así sirve igual en componentes de servidor y de cliente (INC-001).
 * Look and feel (REQ-527): esquinas de 20 px y foto con zoom suave como los mosaicos de ciudades del inicio,
 * insignias en píldora (Airbnb, GetYourGuide), calificación con estrella y conteo (Civitatis, Klook), sombra suave.
 */
/**
 * REQ-855 (PO, 6-11 22:05): `look="showcase"` es la versión de los carruseles del inicio, de la misma familia que
 * «¿A dónde vamos?»: foto más alta (4:5) con degradado inferior sutil, ciudad en mayúsculas espaciadas y color de
 * acento, título más grande y sombra más marcada. `featured` = tarjeta destacada (más ancha; foto 8:5 desde md).
 * La estructura firmada no cambia (REQ-520…526).
 */
export type CardLook = 'standard' | 'showcase';
const LOOK: Record<CardLook, { photo: string; meta: string; title: string; shell: string }> = {
    standard: {
        photo: 'aspect-[4/3]',
        meta: 'text-[11px] tracking-[0.16em] text-[#A9B6D6]',
        title: 'text-lg font-semibold leading-snug',
        shell: 'shadow-[0_12px_32px_-16px_rgba(0,0,0,0.75)]', // REQ-11525: se pinta desde .xc-card-standard (globals.css)
    },
    showcase: {
        photo: 'aspect-[4/5]',
        meta: 'text-[11px] tracking-[0.22em] text-[#EAF54F]',
        title: 'text-xl font-bold leading-[1.15] md:text-[22px]',
        shell: 'shadow-[0_22px_48px_-20px_rgba(0,0,0,0.9)]', // REQ-11525: se pinta desde .xc-card-showcase
    },
};

// REQ-860
// REQ-1564: `priority` = tarjeta arriba del pliegue (eager + prioridad alta); el resto es lazy.
// REQ-11307: `deferPaint` = tarjeta de rejilla bajo el pliegue: no se maqueta ni se pinta hasta acercarse a la pantalla.
export function ExperienceCard({ card, look = 'standard', featured = false, priority = false, deferPaint = false }: { card: ExperienceCardModel; look?: CardLook; featured?: boolean; priority?: boolean; deferPaint?: boolean }) {
    const l = LOOK[look];
    const id = useId(); // REQ-12364: el enlace se llama por título y precio, no por toda la tarjeta.
    return (
        <Link
            href={card.href}
            data-testid="experience-card"
            data-look={look}
            aria-labelledby={card.price ? `${id}t ${id}p` : `${id}t`}
            // REQ-11525: los estilos largos viven en globals.css (.xc-*), así cada tarjeta pesa ~1 KB menos en el HTML.
            className={`group rounded-[20px] xc-card-${look}${deferPaint ? ` ${DEFER_PAINT_CLASS}` : ''}`}
        >
            <div className={`xc-photo ${featured ? 'aspect-[4/5] md:aspect-[8/5]' : l.photo}`}>
                {card.image ? (
                    look === 'showcase' ? (
                        // REQ-1560 (PO, 17-12-2026, opción «Fotos de carruseles más ligeras»): en celular los carruseles del inicio bajan como máximo 480 px.
                        <picture>
                            <source media="(max-width: 640px)" srcSet={transformedSrcSet(card.image, CARRUSEL_MOVIL_WIDTHS)} sizes="80vw" />
                            <img src={transformedSrc(card.image, 640)} srcSet={transformedSrcSet(card.image, [320, 480, 640])} sizes="(max-width: 1024px) 46vw, 320px" alt={card.title} width={640} height={480} {...imgLoading(priority)} className="xc-img" />
                        </picture>
                    ) :
                    <img src={transformedSrc(card.image, 640)} srcSet={transformedSrcSet(card.image, [320, 480, 640])} sizes="(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 320px" alt={card.title} width={640} height={480} {...imgLoading(priority)} className="xc-img" />
                ) : (
                    <span className="flex h-full items-center justify-center text-4xl opacity-50" aria-hidden>🌍</span>
                )}
                {/* REQ-526 + REQ-860: sobre la foto solo la categoría; el degradado no lleva texto ni logo. */}
                <div className="xc-shade" aria-hidden />
                {look === 'showcase' && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-[linear-gradient(180deg,transparent,rgba(18,29,69,0.85))]" aria-hidden />}
                <span data-testid="card-category" className="xc-cat">
                    {card.category}
                </span>
            </div>
            <div className="xc-body">
                {/* REQ-860 (PO, 6-11 22:36, C5 de FREETOUR): «★ Favorito» fuera de la foto, en la fila de ciudad · duración. */}
                {(card.meta || card.favorite) && (
                    <div className="xc-row">
                        <p data-testid="card-meta" className={`font-data min-w-0 truncate uppercase ${l.meta}`}>{card.meta ?? ''}</p>
                        {card.favorite && (
                            <span data-testid="card-favorite" className="xc-fav">
                                <span aria-hidden>★</span> {card.favorite}
                            </span>
                        )}
                    </div>
                )}
                <h3 id={`${id}t`} className={`font-display line-clamp-2 ${l.title}`}>{card.title}</h3>
                {card.description && <p data-testid="card-description" className="xc-desc">{card.description}</p>}
                <div className="mt-auto pt-2">
                    {card.price && (
                        <p id={`${id}p`} data-testid="card-price" className={`text-sm font-semibold ${card.price.free ? 'text-free' : 'text-white'}`}><MontoVisitante text={card.price.text} /></p>
                    )}
                    {card.price?.sub && <p data-testid="card-price-sub" className="text-xs text-[#A9B6D6]"><LineaVisitante text={card.price.sub} main={card.price.text} /></p>}
                    {/* REQ-11140: solo si el proveedor trae el plazo (nunca se inventa). */}
                    {card.freeCancel && <p data-testid="card-free-cancel" className="mt-1 text-xs font-semibold text-free">✓ {card.freeCancel}</p>}
                    <div className="xc-foot">
                        <span data-testid="card-rating" className="shrink-0 whitespace-nowrap">
                            {card.rating && <><span className="text-[#F5B301]" aria-hidden>★</span> <b>{card.rating.value}</b> <span className="text-[#A9B6D6]">· {card.rating.count}</span></>}
                        </span>
                        <span data-testid="card-provider" className="xc-prov">{card.provider ?? ''}</span>
                    </div>
                </div>
            </div>
        </Link>
    );
}
