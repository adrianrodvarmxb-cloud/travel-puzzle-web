'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { CLAVE_CONSENTIMIENTO, EVENTO_CONSENTIMIENTO, leerConsentimiento } from '@/legal/lib/consentimiento';
// REQ-11395: al arrancar solo se evalúa la regla; el cargador de gtag (y los pilares del content_group) se piden tras «Aceptar».
import { debeCargarGa } from '@/analitica/lib/decision';
import { META_CONSENTIMIENTO_DESDE, debeMedirMeta } from '@/analitica/lib/meta';

const permiso = (): string | null => {
  try { return localStorage.getItem(CLAVE_CONSENTIMIENTO); } catch { return null; }
};

/**
 * REQ-11313: Google Analytics 4 solo con consentimiento («Aceptar» en el aviso de cookies) y solo en producción.
 * No pinta nada. `enabled` = la política de cookies está encendida (sin ella no hay aviso para pedir permiso).
 */
export function Analitica({ enabled }: { enabled: boolean }) {
  const path = usePathname() ?? '/';
  const [activa, setActiva] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    const revisar = () => {
      let raw: string | null = null;
      try { raw = localStorage.getItem(CLAVE_CONSENTIMIENTO); } catch { /* sin almacenamiento: sin analítica */ }
      if (!debeCargarGa({ host: window.location.hostname, consentimiento: leerConsentimiento(raw), path: window.location.pathname + window.location.search })) return;
      // REQ-11567: sin GA4 en el EEE ni en el Reino Unido; si no se puede saber el país, tampoco se carga.
      fetch('/api/dirigido', { headers: { Accept: 'application/json' } })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { dirigido?: boolean } | null) => { if (d?.dirigido === true) setActiva(true); })
        .catch(() => { /* sin respuesta: sin analítica */ });
    };
    revisar();
    window.addEventListener(EVENTO_CONSENTIMIENTO, revisar);
    return () => window.removeEventListener(EVENTO_CONSENTIMIENTO, revisar);
  }, [enabled]);

  useEffect(() => {
    if (!activa) return;
    let vivo = true;
    // REQ-11395: módulo aparte, solo con el consentimiento ya dado (REQ-11313 sigue igual: sin «Aceptar» no se pide nada).
    void import('@/analitica/ga-cliente').then(({ actualizarGrupo, cargarGa }) => {
      if (!vivo) return;
      if ((window as { gtag?: unknown }).gtag) actualizarGrupo(window, path);
      else cargarGa(window, document, path);
    });
    // REQ-11952: píxel de Meta, con las mismas condiciones y además el «Aceptar» del texto que nombra a Meta.
    if (debeMedirMeta({ host: window.location.hostname, raw: permiso(), desde: META_CONSENTIMIENTO_DESDE })) {
      void import('@/analitica/meta-cliente').then(({ cargarMeta, medirPagina }) => {
        if (!vivo) return;
        if ((window as { fbq?: unknown }).fbq) medirPagina(window, permiso);
        else cargarMeta(window, document, permiso);
      });
    }
    return () => { vivo = false; };
  }, [activa, path]);

  return null;
}
