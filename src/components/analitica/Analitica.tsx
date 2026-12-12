'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { CLAVE_CONSENTIMIENTO, EVENTO_CONSENTIMIENTO, leerConsentimiento } from '@/legal/lib/consentimiento';
// REQ-11395: al arrancar solo se evalúa la regla; el cargador de gtag (y los pilares del content_group) se piden tras «Aceptar».
import { debeCargarGa } from '@/analitica/lib/decision';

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
      if (debeCargarGa({ host: window.location.hostname, consentimiento: leerConsentimiento(raw) })) setActiva(true);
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
    return () => { vivo = false; };
  }, [activa, path]);

  return null;
}
