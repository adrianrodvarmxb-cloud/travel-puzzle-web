'use client';

import { useEffect, useState } from 'react';
import { useOptionalLanguage } from '@/lib/language-context';
import { textoBotonAvisos } from '@/pwa/lib/boton-avisos';

type Estado = 'oculto' | 'ofrecer' | 'activo' | 'bloqueado' | 'instalar' | 'error';

/** REQ-12520: «Avisarme en este teléfono». Pide permiso solo al tocarlo. Sin llave en el servidor no se pinta. */
export function BotonAvisos({ llave, token, lang: fijo, className = '' }: { llave: string | null; token?: string; lang?: string; className?: string }) {
  const contexto = useOptionalLanguage()?.language;
  const lang = fijo ?? contexto ?? 'es';
  const [estado, setEstado] = useState<Estado>('oculto');

  useEffect(() => {
    if (!llave || !('serviceWorker' in navigator)) return;
    // En iPhone los avisos solo existen con la app instalada.
    if (!('PushManager' in window)) { if (/iPhone|iPad/.test(navigator.userAgent)) setEstado('instalar'); return; }
    if (Notification.permission === 'denied') { setEstado('bloqueado'); return; }
    void navigator.serviceWorker.getRegistration().then(async (r) => setEstado((await r?.pushManager.getSubscription()) ? 'activo' : 'ofrecer'));
  }, [llave]);

  if (estado === 'oculto' || !llave) return null;
  const c = textoBotonAvisos(lang);

  const activar = async () => {
    try {
      if ((await Notification.requestPermission()) !== 'granted') { setEstado('bloqueado'); return; }
      await navigator.serviceWorker.register('/sw.js');
      const r = await navigator.serviceWorker.ready;
      const sub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: llave });
      const res = await fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint, lang, token }) });
      if (!res.ok) { await sub.unsubscribe(); throw new Error(String(res.status)); }
      setEstado('activo');
    } catch {
      setEstado('error');
    }
  };
  const quitar = async () => {
    const r = await navigator.serviceWorker.getRegistration();
    await (await r?.pushManager.getSubscription())?.unsubscribe(); // el servidor borra la dirección al siguiente envío (410)
    setEstado('ofrecer');
  };

  return (
    <div className={`my-4 rounded-2xl border border-white/10 bg-[#0F1A40] p-4 text-sm text-white ${className}`} aria-live="polite">
      {(estado === 'ofrecer' || estado === 'error') && (
        <button type="button" onClick={activar} className="min-h-12 w-full rounded-lg bg-white px-4 font-semibold text-[#0A1330]">{c.activar}</button>
      )}
      {estado === 'activo' && (
        <p className="flex items-center justify-between gap-3">{c.activo}<button type="button" onClick={quitar} className="min-h-11 shrink-0 underline">{c.quitar}</button></p>
      )}
      {estado === 'bloqueado' && <p>{c.bloqueado}</p>}
      {estado === 'instalar' && <p>{c.instalar}</p>}
      {estado === 'error' && <p className="mt-2">{c.error}</p>}
    </div>
  );
}
