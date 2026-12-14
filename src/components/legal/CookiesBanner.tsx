'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useOptionalLanguage } from '@/lib/language-context';
// REQ-11395: solo la regla y la clave (sin textos); la vista con los textos se baja aparte cuando el aviso se va a ver.
import { CLAVE_ENTENDIDO, bannerVisible } from '@/legal/lib/cookies-estado';
import { ANALITICA_CON_CONSENTIMIENTO, CLAVE_CONSENTIMIENTO, avisoConsentimientoVisible, leerConsentimiento } from '@/legal/lib/consentimiento';
import { NOTICE_ATTR, NOTICE_EVENT } from '@/i18n/lib/suggest';
import { whenIdle } from '@/perf/lib/idle';

// REQ-11395 (TBT del inicio): la vista del aviso (textos es/en y botones) no se evalúa al hidratar ninguna página; se pide
// cuando el navegador ya está libre y el visitante todavía no eligió. Sin SSR: el HTML del servidor nunca trae el aviso (INC-001).
const CookiesAviso = dynamic(() => import('./CookiesAviso').then((m) => m.CookiesAviso), { ssr: false });

/**
 * REQ-10788 (Dictamen del abogado, 19-11-2026, puntos 2 y 4): banner informativo de cookies (§B, es/en) con «Entendido» y
 * «Ver política». Solo con COOKIES_POLICY_ENABLED (`enabled` lo decide el servidor, DIP). Sin bitácora por visitante
 * (REQ-10786): el «Entendido» se recuerda en el almacenamiento local del navegador, no en una cookie ni en el servidor.
 * Se decide después de montar: el HTML del servidor no lo trae (INC-001). Recibe solo `enabled` (ISP).
 */
export function CookiesBanner({ enabled }: { enabled: boolean }) {
  const lang = useOptionalLanguage()?.language;
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let vivo = true;
    // REQ-11017: se decide cuando el navegador queda libre, para no competir con el contenido principal (LCP).
    void whenIdle().then(() => {
      if (!vivo) return;
      let entendido: string | null = null;
      let elegido: string | null = null;
      try {
        entendido = localStorage.getItem(CLAVE_ENTENDIDO);
        elegido = localStorage.getItem(CLAVE_CONSENTIMIENTO);
      } catch {
        /* sin almacenamiento: se muestra cada vez */
      }
      setVisible(ANALITICA_CON_CONSENTIMIENTO
        ? avisoConsentimientoVisible({ encendido: enabled, consentimiento: leerConsentimiento(elegido) }) // REQ-11313
        : bannerVisible({ encendido: enabled, entendido })); // REQ-10788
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
  return <CookiesAviso lang={lang} conConsentimiento={ANALITICA_CON_CONSENTIMIENTO} onCerrado={() => setVisible(false)} />;
}
