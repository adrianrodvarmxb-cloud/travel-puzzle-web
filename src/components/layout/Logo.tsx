'use client';

import React, { useEffect, useState } from 'react';
import { whenIdle } from '@/perf/lib/idle';
import { LOGO_POSTER, LOGO_VIDEO } from '@/perf/lib/logo';

type LogoSize = 'sm' | 'md' | 'lg' | 'xl' | number;
type LogoShape = 'square' | 'circle' | 'faded';

interface LogoProps {
  size?: LogoSize;
  shape?: LogoShape;
  className?: string;
  alt?: string;
}

const sizeMap: Record<string, number> = {
  sm: 32,
  md: 48,
  lg: 64,
  xl: 128,
};

const shapeStyles: Record<LogoShape, string> = {
  square: 'rounded-lg',
  circle: 'rounded-full',
  faded: 'rounded-lg opacity-70 blur-[0.5px]',
};

const LOGO_ANIMADO: boolean = false;

/** REQ-11060: primero el cuadro final (≈ 2 KB) y, con el navegador libre, el video animado de ≤ 40 KB. */
function useLogoAnimado(): boolean {
  const [animado, setAnimado] = useState(false);
  useEffect(() => {
    if (!LOGO_ANIMADO) return; // REQ-11981, REQ-11941: bucle sin pausa (WCAG 2.2.2) y logo cortado
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let vivo = true;
    void whenIdle().then(() => { if (vivo) setAnimado(true); });
    return () => { vivo = false; };
  }, []);
  return animado;
}

export const Logo = ({
  size = 'md',
  shape = 'square',
  className = '',
  alt = 'Travel Puzzle Logo'
}: LogoProps) => {
  const pixelSize = typeof size === 'number' ? size : sizeMap[size];
  const shapeClass = shapeStyles[shape];
  const animado = useLogoAnimado();

  return (
    <div
      className={`relative overflow-hidden ${shapeClass} ${className}`}
      style={{ width: pixelSize, height: pixelSize }}
    >
      {animado ? (
        <video
          src={LOGO_VIDEO}
          poster={LOGO_POSTER}
          autoPlay
          muted
          loop
          playsInline
          aria-label={alt}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={LOGO_POSTER} alt={alt} width={pixelSize} height={pixelSize} decoding="async" className="absolute inset-0 h-full w-full object-cover" />
      )}
    </div>
  );
};
