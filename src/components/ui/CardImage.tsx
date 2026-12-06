/* eslint-disable @next/next/no-img-element */
import type { ImgHTMLAttributes } from 'react';
import { cardImageAttrs } from '@/perf/lib/card-image';

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'srcSet' | 'sizes' | 'width' | 'height'> & {
  src: string;
  sizes: string;
  widths?: number[];
  width?: number;
  height?: number;
};

/** REQ-11013: imagen de tarjeta con srcset transformado, sizes y medidas (evita bajar fotos grandes y el salto de diseño). */
export function CardImage({ src, sizes, widths, width, height, alt = '', loading = 'lazy', decoding = 'async', ...rest }: Props) {
  const a = cardImageAttrs(src, { sizes, widths, width, height });
  return <img {...rest} src={a.src} srcSet={a.srcSet} sizes={a.sizes} width={a.width} height={a.height} alt={alt} loading={loading} decoding={decoding} />;
}
