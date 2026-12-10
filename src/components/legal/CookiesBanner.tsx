'use client';

import { useEffect, useState } from 'react';
import { useOptionalLanguage } from '@/lib/language-context';
import { CLAVE_ENTENDIDO, bannerVisible, textoBanner } from '@/legal/lib/cookies';
import { NOTICE_ATTR, NOTICE_EVENT } from '@/i18n/lib/suggest';
import { whenIdle } from '@/perf/lib/idle';
import { BANNER_CLASSES, TEXT_CLASSES, TEXT_OPEN_CLASSES } from '@/legal/lib/cookies-banner-layout';

/**
 * REQ-10788 (Dictamen del abogado, 19-11-2026, puntos 2 y 4): banner informativo de cookies (§B, es/en) con «Entendido» y
 * «Ver política». Solo con COOKIES_POLICY_ENABLED (`enabled` lo decide el servidor, DIP). Sin bitácora por visitante
 * (REQ-10786): el «Entendido» se recuerda en el almacenamiento local del navegador, no en una cookie ni en el servidor.
 * Se decide después de montar: el HTML del servidor no lo trae (INC-001). Recibe solo `enabled` (ISP).
 */
export function CookiesBanner({ enabled }: { enabled: boolean }) {
  const lang = useOptionalLanguage()?.language;
  const [visible, setVisible] = useState(false);
  const [abierto, setAbierto] = useState(false); // REQ-11164

  useEffect(() => {
    let vivo = true;
    // REQ-11017: se decide cuando el navegador queda libre, para no competir con el contenido principal (LCP).
    void whenIdle().then(() => {
      if (!vivo) return;
      let entendido: string | null = null;
      try {
        entendido = localStorage.getItem(CLAVE_ENTENDIDO);
      } catch {
        /* sin almacenamiento: se muestra cada vez */
      }
      setVisible(bannerVisible({ encendido: enabled, entendido })); // REQ-10788
    });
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
    <div role="region" aria-label={t.verPolitica} lang={lang === 'en' ? 'en' : 'es'} data-aviso="cookies" className={BANNER_CLASSES}>
      {/* REQ-11164: barra compacta en celular (2 líneas); «Leer más» abre el texto completo del dictamen. */}
      <span className="flex min-w-0 flex-1 flex-col items-start">
        <span id="aviso-cookies-texto" className={abierto ? TEXT_OPEN_CLASSES : TEXT_CLASSES}>{t.texto}</span>
        {!abierto && (
          <button type="button" aria-expanded={abierto} aria-controls="aviso-cookies-texto" onClick={() => setAbierto(true)} className="font-semibold text-primary underline-offset-2 hover:underline sm:hidden">
            {lang === 'en' ? 'Read more' : 'Leer más'}
          </button>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-3 sm:justify-end">
        <a href="/cookies" className="font-semibold text-primary underline-offset-2 hover:underline">{t.verPolitica}</a>
        <button type="button" onClick={cerrar} className="rounded-lg bg-primary px-3 py-1.5 font-semibold text-primary-foreground hover:opacity-90">{t.entendido}</button>
      </span>
    </div>
  );
}
