'use client';

import { useEffect, useRef, useState } from 'react';
import { escenaEn } from '@/home/lib/escenas';
import { HERO_POSTER, heroVideoHtml } from '@/home/lib/hero-video';

// Fuera del componente: con un objeto nuevo en cada pintado, React 19 reescribe el HTML y el video vuelve a empezar.
const VIDEO_HTML = { __html: heroVideoHtml() };

/**
 * REQ-11772 / REQ-11785: portada solo con video. Debajo va su primer cuadro (se pinta al instante y es el respaldo);
 * el video arranca desde el HTML, sin esperar a JavaScript.
 */
export function HeroVideo({ onScene, pauseLabel, playLabel }: { onScene: (i: number) => void; pauseLabel: string; playLabel: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const video = () => box.current?.querySelector('video') ?? null;

  useEffect(() => {
    const v = video();
    if (!v) return;
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) {
      v.replaceChildren(); // ahorro de datos: se corta la descarga y queda la imagen
      v.load();
      return;
    }
    const playing = () => { setReady(true); setPaused(false); };
    const pause = () => setPaused(true);
    v.addEventListener('playing', playing);
    v.addEventListener('pause', pause);
    const time = () => onScene(escenaEn(v.currentTime)); // REQ-11806
    v.addEventListener('timeupdate', time);
    if (!v.paused && v.readyState > 2) playing(); // ya arrancó antes de hidratar
    return () => { v.removeEventListener('playing', playing); v.removeEventListener('pause', pause); v.removeEventListener('timeupdate', time); };
  }, [onScene]);

  const toggle = () => {
    const v = video();
    if (!v) return;
    if (v.paused) void v.play();
    else v.pause();
  };
  return (
    <>
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[55%] md:inset-0 md:h-full">
        <picture>
          <source media="(max-width: 767px)" srcSet={HERO_POSTER.narrow} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={HERO_POSTER.wide} alt="" fetchPriority="high" className="h-full w-full object-cover" />
        </picture>
        <div ref={box} className="absolute inset-0" suppressHydrationWarning dangerouslySetInnerHTML={VIDEO_HTML} />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(10,19,48,0.55)_0%,rgba(10,19,48,0.55)_45%,rgba(10,19,48,0.65)_80%,#0A1330_100%)]" />
      </div>
      {/* WCAG 2.2.2: lo que se mueve solo más de 5 s se puede pausar. */}
      {ready && (
        <button type="button" onClick={toggle} aria-label={paused ? playLabel : pauseLabel} className="absolute right-3 top-20 z-10 md:top-24 flex h-11 w-11 items-center justify-center rounded-full border border-white/60 bg-[#0A1330]/60 text-white">
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
            {paused ? <path d="M3 1l10 6-10 6z" /> : <path d="M2 1h3.5v12H2zM8.5 1H12v12H8.5z" />}
          </svg>
        </button>
      )}
    </>
  );
}
