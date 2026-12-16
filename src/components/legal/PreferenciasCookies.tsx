'use client';

import { CLAVE_CONSENTIMIENTO } from '@/legal/lib/consentimiento';
import { cookiesGaABorrar } from '@/analitica/lib/ga';

/** REQ-11313: retirar o cambiar el consentimiento. Borra la elección y las cookies de GA, y recarga: el aviso vuelve a salir. */
export function PreferenciasCookies() {
  const cambiar = () => {
    try { localStorage.removeItem(CLAVE_CONSENTIMIENTO); } catch { /* nada */ }
    const nombres = document.cookie.split(';').map((c) => c.split('=')[0].trim());
    for (const n of cookiesGaABorrar(nombres)) {
      for (const dominio of ['', `; domain=.${window.location.hostname.replace(/^www\./, '')}`]) {
        document.cookie = `${n}=; max-age=0; path=/${dominio}`;
      }
    }
    window.location.reload();
  };
  return (
    <div className="mx-auto max-w-3xl px-4 pb-12">
      <button type="button" onClick={cambiar} className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-primary hover:bg-muted">
        Cambiar mis preferencias de cookies
      </button>
    </div>
  );
}
