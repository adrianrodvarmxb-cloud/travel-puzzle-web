'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { LEER_MAS, textoBanner, textoBannerConsentimiento } from '@/legal/lib/cookies-banner';
import { CLAVE_ENTENDIDO } from '@/legal/lib/cookies-estado';
import { CLAVE_CONSENTIMIENTO, EVENTO_CONSENTIMIENTO, valorConsentimiento, type Consentimiento } from '@/legal/lib/consentimiento';
import { ariaMenores } from '@/i18n/lib/aria-menores-copy';
import { clasesAvisoCookies, TEXT_CLASSES, TEXT_OPEN_CLASSES } from '@/legal/lib/cookies-banner-layout';

/**
 * REQ-10788 / REQ-11164 / REQ-11313: vista del aviso de cookies (la misma de antes, sin cambios). REQ-11395: vive en su
 * propio módulo para que `CookiesBanner` la pida con `next/dynamic` solo cuando el aviso se va a ver.
 * `conConsentimiento` = `ANALITICA_CON_CONSENTIMIENTO`; `onCerrado` avisa al contenedor que el visitante ya eligió.
 */
// REQ-11395
export function CookiesAviso({ lang, conConsentimiento, onCerrado }: { lang: string | undefined; conConsentimiento: boolean; onCerrado: () => void }) {
  const [abierto, setAbierto] = useState(false); // REQ-11164
  const ruta = usePathname(); // REQ-11773: en el inicio el aviso es una barra abajo
  if (conConsentimiento) return <AvisoConsentimiento lang={lang} onElegido={onCerrado} />;
  const t = textoBanner(lang);
  const cerrar = () => {
    try { localStorage.setItem(CLAVE_ENTENDIDO, new Date().toISOString().slice(0, 10)); } catch { /* nada */ }
    onCerrado();
  };
  return (
    <div role="region" aria-label={ariaMenores(lang ?? 'es').cookies} lang={lang ?? 'es'} data-aviso="cookies" className={clasesAvisoCookies(ruta)}>
      {/* REQ-11164: barra compacta en celular (2 líneas); «Leer más» abre el texto completo del dictamen. */}
      <span className="flex min-w-0 flex-1 flex-col items-start">
        <span id="aviso-cookies-texto" className={abierto ? TEXT_OPEN_CLASSES : TEXT_CLASSES}>{t.texto}</span>
        {!abierto && (
          <button type="button" aria-expanded={abierto} aria-controls="aviso-cookies-texto" onClick={() => setAbierto(true)} className="font-semibold text-primary underline-offset-2 hover:underline sm:hidden">
            {LEER_MAS[lang ?? 'es']}
          </button>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-3 sm:justify-end">
        <a href="/cookies" className="font-semibold text-primary underline-offset-2 hover:underline">{t.verPolitica}</a>
        <button type="button" onClick={cerrar} className="relative after:absolute after:inset-x-0 after:-inset-y-[7px] rounded-lg border border-primary px-3 py-1.5 font-semibold text-primary hover:bg-muted">{t.entendido}</button>
      </span>
    </div>
  );
}

/**
 * REQ-11313 (decisión del PO, 12-12-2026): aviso con «Aceptar» y «Solo necesarias», como Civitatis y GetYourGuide. Los dos
 * botones pesan igual a la vista (nadie acepta por descuido). «Ver política» pasa junto al texto para que en celular quepan
 * los dos botones sin apretar el texto.
 */
function AvisoConsentimiento({ lang, onElegido }: { lang: string | undefined; onElegido: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const ruta = usePathname(); // REQ-11469
  const t = textoBannerConsentimiento(lang);
  const elegir = (c: Consentimiento) => {
    try { localStorage.setItem(CLAVE_CONSENTIMIENTO, valorConsentimiento(c, new Date().toISOString())); } catch { /* nada */ }
    window.dispatchEvent(new Event(EVENTO_CONSENTIMIENTO));
    onElegido();
  };
  const boton = "relative after:absolute after:inset-x-0 after:-inset-y-[7px] rounded-lg border border-primary px-3 py-1.5 font-semibold";
  return (
    <div role="region" aria-label={ariaMenores(lang ?? 'es').cookies} lang={lang ?? 'es'} data-aviso="cookies" className={clasesAvisoCookies(ruta)}>
      <span className="flex min-w-0 flex-1 flex-col items-start">
        <span id="aviso-cookies-texto" className={abierto ? TEXT_OPEN_CLASSES : TEXT_CLASSES}>{t.texto}</span>
        <span className="flex gap-3">
          {!abierto && (
            <button type="button" aria-expanded={abierto} aria-controls="aviso-cookies-texto" onClick={() => setAbierto(true)} className="font-semibold text-primary underline-offset-2 hover:underline sm:hidden">
              {LEER_MAS[lang ?? 'es']}
            </button>
          )}
          <a href="/cookies" className="font-semibold text-primary underline-offset-2 hover:underline">{t.verPolitica}</a>
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-stretch gap-3.5 sm:flex-row sm:justify-end sm:gap-3">
        <button type="button" onClick={() => elegir('necesarias')} className={`${boton} text-primary hover:bg-muted`}>{t.soloNecesarias}</button>
        <button type="button" onClick={() => elegir('aceptadas')} className={`${boton} text-primary hover:bg-muted`}>{t.aceptar}</button>
      </span>
    </div>
  );
}
