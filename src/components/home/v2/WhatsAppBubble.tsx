'use client';

import { useEffect, useState } from 'react';
import { useLanguage } from '@/lib/language-context';
import { bubbleVisible } from '@/home/lib/bubble';
import { homeCopy, waLink } from '@/home/lib/copy';
import { imgLoading } from '@/perf/lib/image';

/** WhatsApp: en celular junto al menú, en escritorio flotante abajo a la derecha. revealAfter (REQ-045): en celular aparece al bajar esos px. */
// REQ-12451: en escritorio se oculta mientras el aviso de cookies está abierto, para no tapar «Aceptar».
export function WhatsAppBubble({ whatsapp, revealAfter }: { whatsapp?: string; revealAfter?: number }) {
  const { language } = useLanguage();
  const [show, setShow] = useState(!revealAfter);
  useEffect(() => {
    if (!revealAfter) return;
    const f = () => setShow(bubbleVisible({ scrollY: window.scrollY, width: window.innerWidth, revealAfter }));
    f();
    window.addEventListener('scroll', f, { passive: true });
    window.addEventListener('resize', f);
    return () => { window.removeEventListener('scroll', f); window.removeEventListener('resize', f); };
  }, [revealAfter]);
  const c = homeCopy(language);
  const href = waLink(whatsapp, c.expertWa);
  if (!href || !show) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={c.waBubble}
      title={c.waBubble}
      className="fixed right-16 top-[10px] z-50 rounded-full md:bottom-5 md:right-5 md:top-auto [body:has([data-menu-open])_&]:hidden [body:has([data-mila-sitio])_&]:hidden md:[body:has([data-aviso=cookies])_&]:hidden shadow-[0_8px_24px_rgba(10,19,48,0.35)] transition-transform hover:scale-105"
    >
      {/* REQ-11308: lazy para que React no lo precargue en el <head> junto a la foto LCP del carrusel. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/social/whatsapp.png" alt="" width={60} height={60} className="h-11 w-11 rounded-full md:h-[60px] md:w-[60px]" /* REQ-11939, UX-53: en celular vive en la barra de arriba, no tapa contenido */ {...imgLoading(false)} />
    </a>
  );
}
