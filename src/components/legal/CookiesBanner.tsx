'use client';

import { useEffect, useState } from 'react';
import { useOptionalLanguage } from '@/lib/language-context';
import { CLAVE_ENTENDIDO, bannerVisible, textoBanner } from '@/legal/lib/cookies';
import { NOTICE_ATTR, NOTICE_EVENT } from '@/i18n/lib/suggest';
import { whenIdle } from '@/perf/lib/idle'; // REQ-11017

/**
 * REQ-10788 (Dictamen del abogado, 19-11-2026, puntos 2 y 4): banner informativo de cookies (§B, es/en) con «Entendido» y
 * «Ver política». Solo con COOKIES_POLICY_ENABLED (`enabled` lo decide el servidor, DIP). Sin bitácora por visitante
 * (REQ-10786): el «Entendido» se recuerda en el almacenamiento local del navegador, no en una cookie ni en el servidor.
 * Se decide después de montar: el HTML del servidor no lo trae (INC-001). Recibe solo `enabled` (ISP).
 */
// REQ-11017: celular = franja pegada al borde inferior (texto chico, botones a la derecha); desde sm = tarjeta abajo a la
// derecha de ≤ 360 px. Así no tapa el buscador del hero, el H1 ni la primera tarjeta. El texto es el §B literal (no se recorta).
export const COOKIES_BANNER_CLASS = "fixed inset-x-0 bottom-0 z-50 flex items-center gap-2 border-t border-border bg-background px-3 py-1.5 text-[11px] leading-snug shadow-lg sm:inset-x-auto sm:bottom-4 sm:right-4 sm:w-[360px] sm:flex-col sm:items-stretch sm:gap-2 sm:rounded-xl sm:border sm:px-4 sm:py-3 sm:text-xs";

export function CookiesBanner({ enabled }: { enabled: boolean }) {
  const lang = useOptionalLanguage()?.language;
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let entendido: string | null = null;
    try {
      entendido = localStorage.getItem(CLAVE_ENTENDIDO);
    } catch {
      /* sin almacenamiento: se muestra cada vez */
    }
    // REQ-11017: se pinta cuando el navegador queda libre, así nunca es el LCP de la página.
    let vivo = true;
    const mostrar = bannerVisible({ encendido: enabled, entendido }); // REQ-10788
    if (mostrar) whenIdle().then(() => { if (vivo) setVisible(true); });
    else setVisible(false);
    return () => { vivo = false; };
  }, [enabled]);

  // REQ-11069 (pedido de ficha C1): un aviso a la vez. Mientras este está abierto, el de idioma espera (lo lee de aquí).
  useEffect(() => {
    const root = document.documentElement;
    if (visible) root.dataset[NOTICE_ATTR] = '1';
    else delete root.dataset[NOTICE_ATTR];
    window.dispatchEvent(new Event(NOTICE_EVENT));
  }, [visible]);

  if (!visible) return null;
  const t = textoBanner(lang);
  const cerrar = () => {
    try { localStorage.setItem(CLAVE_ENTENDIDO, new Date().toISOString().slice(0, 10)); } catch { /* nada */ }
    setVisible(false);
  };
  return (
    <div role="region" aria-label={t.verPolitica} lang={lang === 'en' ? 'en' : 'es'} data-aviso="cookies" className={COOKIES_BANNER_CLASS}>
      <span className="flex-1">{t.texto}</span>
      <span className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
        <a href="/cookies" className="font-semibold text-primary underline-offset-2 hover:underline">{t.verPolitica}</a>
        <button type="button" onClick={cerrar} className="rounded-lg bg-primary px-2.5 py-1 font-semibold text-primary-foreground hover:opacity-90">{t.entendido}</button>
      </span>
    </div>
  );
}
