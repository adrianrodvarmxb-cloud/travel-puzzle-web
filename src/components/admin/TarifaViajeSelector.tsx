'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export interface ViajeElegible { id: string; etiqueta: string; opciones: { id: string; nombre: string }[] }

/** REQ-11695: el PO liga el aviso de tarifa al viaje y la opción del sitio; después ve el antes → después y confirma. */
export function TarifaViajeSelector({ id, viajes, tripId, optionId, api = '/api/admin/tarifas', boton = 'Ver cambio' }: { id: string; api?: string; boton?: string; viajes: ViajeElegible[]; tripId?: string | null; optionId?: string | null }) {
    const router = useRouter();
    const [viaje, setViaje] = useState(tripId ?? '');
    const [opcion, setOpcion] = useState(optionId ?? '');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const opciones = viajes.find((v) => v.id === viaje)?.opciones ?? [];
    if (!viajes.length) return <p className="mt-3 text-xs text-[#FFCF70]">Este proveedor no tiene viajes ligados a su agencia en el sitio, así que no se puede elegir el viaje.</p>;
    async function ligar() {
        setBusy(true); setError('');
        const res = await fetch(`${api}/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accion: 'ligar', tripId: viaje, optionId: opcion }) });
        const r = (await res.json().catch(() => ({}))) as { motivo?: string; error?: string };
        if (!res.ok) setError(r.motivo ?? r.error ?? 'No se pudo');
        setBusy(false);
        router.refresh();
    }
    return (
        <div className="mt-3 flex flex-wrap items-center gap-2">
            <select aria-label="Viaje" value={viaje} onChange={(e) => { setViaje(e.target.value); setOpcion(''); }} className="max-w-full rounded-full border border-white/20 bg-[#0A1330] min-h-12 px-4 text-base text-white">
                <option value="">Elige el viaje</option>
                {viajes.map((v) => <option key={v.id} value={v.id}>{v.etiqueta}</option>)}
            </select>
            <select aria-label="Opción" value={opcion} onChange={(e) => setOpcion(e.target.value)} disabled={!opciones.length} className="rounded-full border border-white/20 bg-[#0A1330] min-h-12 px-4 text-base text-white disabled:opacity-50">
                <option value="">Elige la opción</option>
                {opciones.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
            </select>
            <button type="button" disabled={busy || !viaje || !opcion} onClick={ligar} className="rounded-full border border-white/20 min-h-12 px-5 text-base font-semibold text-white disabled:opacity-50">{boton}</button>
            {error && <span className="text-xs text-[#FF8A8A]">{error}</span>}
        </div>
    );
}
