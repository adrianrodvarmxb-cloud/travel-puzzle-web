// REQ-11013: atributos de la imagen de una tarjeta (antes webp de 800 px para celdas de 173 px y <img> sin medidas).
import { transformedSrc, transformedSrcSet } from './image';

export const CARD_WIDTHS = [320, 480, 640];
export const THUMB_WIDTHS = [112];

export interface CardImageAttrs { src: string; srcSet?: string; sizes: string; width: number; height: number }

// REQ-11013
export function cardImageAttrs(src: string, o: { sizes: string; widths?: number[]; width?: number; height?: number }): CardImageAttrs {
  const widths = o.widths ?? CARD_WIDTHS;
  const max = widths[widths.length - 1];
  const srcSet = widths.length > 1 ? transformedSrcSet(src, widths) : undefined;
  return { src: transformedSrc(src, max), srcSet, sizes: o.sizes, width: o.width ?? 640, height: o.height ?? 427 };
}
