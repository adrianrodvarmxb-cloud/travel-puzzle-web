'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { AccionPanel } from '@/proveedores/lib/cambios-propuesta';

type Accion = Exclude<AccionPanel, 'ligar'>;
const ETIQUETA: Record<Accion, string> = { autorizar: 'Autorizar', cargado: 'Ya está en la ficha', revertir: 'Volver al precio anterior', descartar: 'Descartar' };

/** REQ-10684, REQ-10678: botones de un cambio de proveedor. Los que cambian un precio al momento piden un segundo toque. */
export function CambioControl({ numero, acciones, texto }: { numero: number; acciones: AccionPanel[]; texto: boolean }) {
    const router = useRouter();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [porConfirmar, setPorConfirmar] = useState<Accion | null>(null);
    async function enviar(accion: Accion) {
        if (accion !== 'cargado' && porConfirmar !== accion) return setPorConfirmar(accion);
        setBusy(true); setError('');
        try {
            const res = await fetch(`/api/admin/cambios/${numero}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accion }) });
            const r = (await res.json().catch(() => ({}))) as { motivo?: string; error?: string };
            if (!res.ok) setError(r.motivo ?? r.error ?? 'No se pudo guardar. Vuelve a intentarlo.');
        } catch { setError('No hay conexión. Vuelve a intentarlo.'); }
        setBusy(false); setPorConfirmar(null);
        router.refresh();
    }
    if (!acciones.length) return null;
    return (
        <div className="mt-4 flex flex-wrap items-center gap-2">
            {(acciones as Accion[]).map((a) => (
                <button key={a} type="button" disabled={busy} onClick={() => enviar(a)}
                    className={`min-h-12 rounded-full border px-5 text-base font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7CC4FF] disabled:opacity-50 ${a === 'autorizar' || a === 'cargado' ? 'border-[#EAF54F] bg-[#EAF54F] text-[#0A1330]' : 'border-white/40 text-white'}`}>
                    {porConfirmar === a ? `Sí, ${(a === 'autorizar' && texto ? 'aprobar' : ETIQUETA[a]).toLowerCase()}` : a === 'autorizar' && texto ? 'Aprobar' : ETIQUETA[a]}
                </button>
            ))}
            {porConfirmar && <button type="button" onClick={() => setPorConfirmar(null)} className="min-h-12 px-3 text-base text-white underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7CC4FF]">Cancelar</button>}
            <span role="status" className="text-sm text-[#FF9C9C]">{error}</span>
        </div>
    );
}
