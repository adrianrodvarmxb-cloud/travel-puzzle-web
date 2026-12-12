'use client';

import type { FormEvent, ReactNode } from 'react';

/**
 * REQ-11333 · Formulario GET que se manda solo al cambiar cualquier campo (como el selector de personas de los
 * referentes: el total se recalcula al instante, sin botón «Actualizar»). Sin JavaScript, el botón dentro de
 * `<noscript>` sigue mandando el formulario. No calcula nada: la página lo hace en el servidor con la URL nueva.
 */
export function AutoSubmitForm({ action, className, children, fallbackLabel }: { action?: string; className?: string; children: ReactNode; fallbackLabel: string }) {
  const onChange = (e: FormEvent<HTMLFormElement>) => {
    const form = e.currentTarget;
    if (typeof form.requestSubmit === 'function') form.requestSubmit();
    else form.submit();
  };
  return (
    <form method="get" action={action} className={className} onChange={onChange} data-auto-submit="">
      {children}
      <noscript>
        <button type="submit" className="rounded-full bg-white/20 px-5 py-2 text-sm font-semibold text-white hover:bg-white/30">{fallbackLabel}</button>
      </noscript>
    </form>
  );
}
