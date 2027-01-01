'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useOptionalLanguage } from '@/lib/language-context';
import { NOTICE_ATTR, NOTICE_EVENT } from '@/i18n/lib/suggest';
import { esIos, modoAviso, textoInstalar } from '@/pwa/lib/instalar';

const CLAVE = 'tp-instalar-cerrado';
type PeticionInstalar = Event & { prompt: () => Promise<unknown> };

/**
 * REQ-12518: aviso pequeño, no modal y descartable para instalar la app. El navegador no deja instalar sin un toque.
 * Comparte `data-aviso` con cookies e idioma: sube sobre la barra fija de reserva en celular (globals.css).
 */
export function AvisoInstalar() {
  const lang = useOptionalLanguage()?.language ?? 'es';
  const ruta = usePathname() ?? '/';
  const [peticion, setPeticion] = useState<PeticionInstalar | null>(null);
  const [modo, setModo] = useState<'boton' | 'ios' | null>(null);

  useEffect(() => {
    const guardar = (e: Event) => { e.preventDefault(); setPeticion(e as PeticionInstalar); };
    const instalada = () => { setPeticion(null); setModo(null); };
    window.addEventListener('beforeinstallprompt', guardar);
    window.addEventListener('appinstalled', instalada);
    return () => {
      window.removeEventListener('beforeinstallprompt', guardar);
      window.removeEventListener('appinstalled', instalada);
    };
  }, []);

  useEffect(() => {
    const decidir = () => {
      let descartado = false;
      try { descartado = localStorage.getItem(CLAVE) === '1'; } catch { /* sin almacenamiento */ }
      setModo(modoAviso({
        ruta,
        descartado,
        instalada: window.matchMedia('(display-mode: standalone)').matches,
        cookiesAbierto: document.documentElement.dataset[NOTICE_ATTR] === '1',
        puedePedir: peticion !== null,
        ios: esIos(navigator.userAgent, navigator.maxTouchPoints),
      }));
    };
    // Espera a que el aviso de cookies se decida primero (y no compite con la primera pantalla).
    const espera = window.setTimeout(() => {
      decidir();
      window.addEventListener(NOTICE_EVENT, decidir);
    }, 3000);
    return () => {
      window.clearTimeout(espera);
      window.removeEventListener(NOTICE_EVENT, decidir);
    };
  }, [ruta, peticion]);

  if (!modo) return null;
  const c = textoInstalar(lang);
  const cerrar = () => {
    try { localStorage.setItem(CLAVE, '1'); } catch { /* nada */ }
    setModo(null);
  };
  const instalar = async () => {
    await peticion?.prompt();
    cerrar();
  };
  return (
    <div role="region" aria-label={c.boton} lang={lang} data-aviso="instalar" className="fixed bottom-4 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-2 rounded-xl border border-border bg-background py-2 pl-4 pr-2 text-sm shadow-lg [body:has([data-aviso=idioma])_&]:hidden [body:has([data-boton-vista])_&]:max-lg:bottom-24">
      <span className="flex-1">{modo === 'ios' ? c.ios : c.texto}</span>
      {modo === 'boton' && (
        <button type="button" onClick={instalar} className="min-h-11 shrink-0 rounded-lg bg-[#0A1330] px-4 font-semibold text-white">{c.boton}</button>
      )}
      <button type="button" onClick={cerrar} aria-label={c.cerrar} className="min-h-11 min-w-11 shrink-0 rounded-lg text-xl text-muted-foreground hover:bg-muted">×</button>
    </div>
  );
}
