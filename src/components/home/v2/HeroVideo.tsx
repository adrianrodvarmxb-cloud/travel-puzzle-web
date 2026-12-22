'use client';

import { useEffect, useRef, useState } from 'react';
import { heroVideoSrc } from '@/home/lib/hero-video';
import { whenIdle } from '@/perf/lib/idle';

/**
 * REQ-11772: video de fondo de la portada, encima de la foto (que sigue siendo lo primero que se pinta y el respaldo).
 * Se pide cuando la página ya cargó; si no puede reproducirse, no se ve nada y queda la foto.
 */
export function HeroVideo({ onPlaying, pauseLabel, playLabel }: { onPlaying: () => void; pauseLabel: string; playLabel: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    let alive = true;
    // Arranca solo, sin esperar toque (PO, 22-12-2026), pero hasta que la página ya cargó: no compite con la foto.
    function load() {
      void whenIdle().then(() => {
        if (!alive) return;
        setSrc(heroVideoSrc({
          width: window.innerWidth,
          reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          saveData: !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData,
        }));
      });
    }
    if (document.readyState === 'complete') load();
    else window.addEventListener('load', load, { once: true });
    return () => { alive = false; window.removeEventListener('load', load); };
  }, []);

  if (!src) return null;
  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) void v.play();
    else v.pause();
  };
  return (
    <>
      {/* En celular, un punto menos alto que la foto (55 %): así nunca es el elemento más grande (LCP). */}
      <div aria-hidden="true" className={`absolute inset-x-0 top-0 h-[54%] md:inset-0 md:h-full transition-opacity duration-1000 ${ready ? 'opacity-100' : 'opacity-0'}`}>
        <video
          ref={ref}
          src={src}
          autoPlay
          muted
          loop
          playsInline
          onPlaying={() => { setReady(true); setPaused(false); onPlaying(); }}
          onPause={() => setPaused(true)}
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(10,19,48,0.55)_0%,rgba(10,19,48,0.4)_45%,rgba(10,19,48,0.6)_80%,#0A1330_100%)]" />
      </div>
      {/* WCAG 2.2.2: lo que se mueve solo más de 5 s se puede pausar. */}
      {ready && (
        <button type="button" onClick={toggle} aria-label={paused ? playLabel : pauseLabel} className="absolute right-3 top-20 z-10 md:top-24 flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-[#0A1330]/60 text-white">
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
            {paused ? <path d="M3 1l10 6-10 6z" /> : <path d="M2 1h3.5v12H2zM8.5 1H12v12H8.5z" />}
          </svg>
        </button>
      )}
    </>
  );
}
