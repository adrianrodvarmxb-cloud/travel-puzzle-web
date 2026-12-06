/* eslint-disable @next/next/no-img-element */
import { imgLoading, transformedSrc, transformedSrcSet } from '@/perf/lib/image';

/** Tarjeta (listas): ancho de la columna; mosaico: celda de destino más chica. */
export const CARD_SIZES = '(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 320px';
export const TILE_SIZES = '(max-width: 640px) 46vw, (max-width: 1024px) 30vw, 240px';

// REQ-11013: la foto de toda tarjeta pide el ancho que se ve (srcset 320/480/640) y reserva su caja (width/height).
export function CardImage({ src, alt, className, sizes = CARD_SIZES, priority = false }: { src: string; alt: string; className?: string; sizes?: string; priority?: boolean }) {
    return <img src={transformedSrc(src, 640)} srcSet={transformedSrcSet(src, [320, 480, 640])} sizes={sizes} alt={alt} width={640} height={480} {...imgLoading(priority)} className={className} />;
}
