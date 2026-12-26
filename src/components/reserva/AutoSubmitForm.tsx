'use client';

import { useEffect, useRef, type ReactNode } from 'react';

const ESPERA_MS = 500;

/**
 * REQ-11333 · Formulario GET que se manda solo al cambiar cualquier campo (como el selector de personas de los
 * referentes: el total se recalcula sin botón «Actualizar»). Sin JavaScript, el botón dentro de `<noscript>` sigue
 * mandando el formulario. No calcula nada: la página lo hace en el servidor con la URL nueva.
 * REQ-11775: espera a que la persona termine de tocar «+»; mientras, `data-pendiente` deja apagar el total y
 * «Continuar» (`peer`), que todavía son los de antes.
 */
export function AutoSubmitForm({ action, className, children, fallbackLabel }: { action?: string; className?: string; children: ReactNode; fallbackLabel: string }) {
  const form = useRef<HTMLFormElement>(null);
  const reloj = useRef<number | undefined>(undefined);
  useEffect(() => {
    // Al volver con «atrás» el navegador guarda la página a medias: se regresa a lo que dice la URL.
    const alVolver = (e: PageTransitionEvent) => { if (e.persisted && form.current?.dataset.pendiente) window.location.reload(); };
    window.addEventListener('pageshow', alVolver);
    return () => { window.removeEventListener('pageshow', alVolver); window.clearTimeout(reloj.current); };
  }, []);
  const onChange = () => {
    const f = form.current;
    if (!f) return;
    window.clearTimeout(reloj.current);
    f.dataset.pendiente = 'true';
    // Un número fuera de rango o vacío no se manda: el navegador dice cuál es el límite junto al campo.
    reloj.current = window.setTimeout(() => f.requestSubmit(), ESPERA_MS);
  };
  return (
    <form ref={form} method="get" action={action} className={`peer ${className ?? ''}`} onChange={onChange} data-auto-submit="">
      {children}
      <noscript>
        <button type="submit" className="rounded-full bg-white/20 px-5 py-2 text-sm font-semibold text-white hover:bg-white/30">{fallbackLabel}</button>
      </noscript>
    </form>
  );
}
